import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyPassword, getAuthCookieOptions } from "@/lib/auth/jwt";
import { attachSessionCookie, createAuthenticatedSession } from "@/lib/auth/session-server";
import { checkRateLimit, recordFailedAttempt, resetFailedAttempts, getClientIp } from "@/lib/auth/rate-limiter";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyTotpCode, redeemRecoveryCode } from "@/lib/auth/totp";
import { decryptSecret } from "@/lib/security/encryption";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";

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

    // 3. Find User by email
    const user = await prisma.user.findUnique({
      where: { email: cleanIdentifier },
    });

    if (!user) {
      await recordFailedAttempt(cleanIdentifier, clientIp);
      return NextResponse.json(
        {
          code: "ACCOUNT_NOT_FOUND",
          message: "No District19 account found for this email. Please create an account first.",
        },
        { status: 404 }
      );
    }

    // Check if account is deactivated
    if (!user.isActive) {
      return NextResponse.json(
        { message: "This account has been deactivated. Please contact support." },
        { status: 403 }
      );
    }

    // 4. Verify Password Hash (OAuth-only accounts have null passwordHash)
    if (!user.passwordHash) {
      await recordFailedAttempt(user.email, clientIp);
      return NextResponse.json(
        {
          message:
            "This account was created via Google or Facebook. Please sign in with your social provider or reset your password.",
        },
        { status: 401 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      const failed = await recordFailedAttempt(user.email, clientIp);
      return NextResponse.json(
        { message: failed.message },
        { status: 401 }
      );
    }

    // 5. Optional 2FA Verification (only when enabled on the account)
    if (user.twoFactorEnabled && user.twoFactorSecret) {
      // If recovery code provided
      if (recoveryCode) {
        const redemption = redeemRecoveryCode(user.recoveryCodes, recoveryCode);
        if (!redemption.isValid) {
          await recordFailedAttempt(user.email, clientIp);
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
          await recordFailedAttempt(user.email, clientIp);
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

    // 8. Session Duration: 8 hours for Admin/Staff sessions, 7 days inactivity for customers
    const isAdminUser = ["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"].includes(user.role);
    const sessionMaxAgeSeconds = isAdminUser ? 8 * 60 * 60 : 7 * 24 * 60 * 60;

    const used2FA = Boolean(user.twoFactorEnabled && (twoFactorCode || recoveryCode));
    const loginMethod = used2FA ? "password_2fa" : "password";

    const { token } = await createAuthenticatedSession({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      req,
      loginMethod,
      maxAgeSeconds: sessionMaxAgeSeconds,
    });

    // Update lastActiveAt, lastLoginAt, lastLoginMethod in PostgreSQL
    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastActiveAt: new Date(),
        lastLoginAt: new Date(),
        lastLoginMethod: loginMethod,
      },
    });

    await claimGuestOrdersForUser(user.id, user.email, user.phone);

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
        emailVerified: user.emailVerified,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
        twoFactorEnabled: user.twoFactorEnabled,
        hasPassword: true,
      },
    });

    // 10. Set hardened httpOnly cookie
    return attachSessionCookie(response, token, sessionMaxAgeSeconds);
  } catch (error: any) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { message: "An unexpected error occurred during authentication" },
      { status: 500 }
    );
  }
}
