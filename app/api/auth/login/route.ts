import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyPassword, signToken, getAuthCookieOptions } from "@/lib/auth/jwt";
import { checkRateLimit, recordFailedAttempt, resetFailedAttempts, getClientIp } from "@/lib/auth/rate-limiter";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyTotpCode, redeemRecoveryCode } from "@/lib/auth/totp";
import { decryptSecret } from "@/lib/security/encryption";

export async function POST(req: Request) {
  try {
    // 1. CSRF Verification
    const csrfCheck = validateCsrf(req);
    if (!csrfCheck.isValid && csrfCheck.errorResponse) {
      return csrfCheck.errorResponse;
    }

    const clientIp = getClientIp(req);
    const userAgent = req.headers.get("user-agent") || "";

    const body = await req.json();
    const { email, password, twoFactorCode, recoveryCode } = body;

    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 }
      );
    }

    const cleanIdentifier = email.toLowerCase().trim();

    // 2. Rate Limiting Check (PostgreSQL persistent tracking)
    const rateLimit = await checkRateLimit(cleanIdentifier, clientIp);
    if (rateLimit.isLocked) {
      await createAuditLog({
        actorEmail: cleanIdentifier,
        action: "SECURITY_LOCKOUT",
        entity: "Auth",
        ipAddress: clientIp,
        userAgent,
      });

      return NextResponse.json(
        {
          message: rateLimit.message || "Account is temporarily locked. Please try again later.",
          code: "ACCOUNT_LOCKED",
          retryAfter: rateLimit.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    // 3. Find User
    const user = await prisma.user.findFirst({
      where: cleanIdentifier === "admin"
        ? { role: { in: ["SUPER_ADMIN", "ADMIN"] } }
        : { email: cleanIdentifier },
    });

    if (!user) {
      const failed = await recordFailedAttempt(cleanIdentifier, clientIp);
      return NextResponse.json(
        { message: failed.message },
        { status: 401 }
      );
    }

    // Check if account is deactivated
    if (!user.isActive) {
      return NextResponse.json(
        { message: "This account has been deactivated. Please contact support." },
        { status: 403 }
      );
    }

    // 4. Verify Password Hash
    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      const failed = await recordFailedAttempt(user.email, clientIp);
      return NextResponse.json(
        { message: failed.message },
        { status: 401 }
      );
    }

    // 5. Mandatory 2FA for SUPER_ADMIN Accounts
    if (user.role === "SUPER_ADMIN" && (!user.twoFactorEnabled || !user.twoFactorSecret)) {
      const setupToken = signToken(
        {
          userId: user.id,
          email: user.email,
          name: user.name,
          role: "SUPER_ADMIN_PENDING_2FA",
          tokenVersion: user.tokenVersion,
        },
        "15m"
      );

      return NextResponse.json({
        requires2FASetup: true,
        setupToken,
        message: "Two-factor authentication is strictly mandatory for SUPER_ADMIN. Please complete 2FA setup to access the control panel.",
      });
    }

    // 6. 2FA Verification (if enabled on account)
    if (user.twoFactorEnabled && user.twoFactorSecret) {
      // If recovery code provided
      if (recoveryCode) {
        const redemption = redeemRecoveryCode(user.recoveryCodes, recoveryCode);
        if (!redemption.isValid) {
          return NextResponse.json(
            { message: "Invalid or already-used backup recovery code." },
            { status: 401 }
          );
        }

        // Update remaining recovery codes in PostgreSQL
        await prisma.user.update({
          where: { id: user.id },
          data: { recoveryCodes: redemption.updatedJson },
        });

        await createAuditLog({
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          action: "UPDATE",
          entity: "User",
          entityId: user.id,
          afterState: { recoveryCodeRedeemed: true, remainingCodes: redemption.remainingCount },
          ipAddress: clientIp,
          userAgent,
        });
      } else {
        // Standard TOTP 6-digit code
        if (!twoFactorCode) {
          return NextResponse.json({
            requires2FA: true,
            message: "Two-factor authentication code required.",
          });
        }

        // Decrypt secret from database
        const decryptedSecret = decryptSecret(user.twoFactorSecret);
        const lastStep = user.lastTotpCounter || 0;
        const totpCheck = verifyTotpCode(decryptedSecret, twoFactorCode, lastStep);

        if (!totpCheck.isValid) {
          return NextResponse.json(
            { message: totpCheck.reason || "Invalid two-factor authentication code." },
            { status: 401 }
          );
        }

        // Update lastTotpCounter to prevent replay attacks
        await prisma.user.update({
          where: { id: user.id },
          data: { lastTotpCounter: totpCheck.step },
        });
      }
    }

    // 7. Reset Rate Limiter on successful credentials
    await resetFailedAttempts(user.email, clientIp);

    // 8. Session Duration: 8 hours for Admin/Staff sessions, 24 hours for customer
    const isAdminUser = ["SUPER_ADMIN", "MANAGER", "STAFF"].includes(user.role);
    const sessionExpiry = isAdminUser ? "8h" : "24h";
    const sessionMaxAgeSeconds = isAdminUser ? 8 * 60 * 60 : 24 * 60 * 60;

    const token = signToken(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      sessionExpiry
    );

    // Update lastActiveAt in PostgreSQL
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    // 9. Record Login in AuditLog
    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "LOGIN",
      entity: "User",
      entityId: user.id,
      ipAddress: clientIp,
      userAgent,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });

    // 10. Set hardened httpOnly cookie
    const cookieOptions = getAuthCookieOptions(sessionMaxAgeSeconds);
    response.cookies.set("d19_token", token, cookieOptions);

    return response;
  } catch (error: any) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { message: "An unexpected error occurred during authentication" },
      { status: 500 }
    );
  }
}
