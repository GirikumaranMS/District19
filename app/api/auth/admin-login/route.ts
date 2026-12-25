import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyPassword, isStaffOrAbove } from "@/lib/auth/jwt";
import { attachSessionCookie, createAuthenticatedSession } from "@/lib/auth/session-server";
import {
  checkRateLimit,
  recordFailedAttempt,
  resetFailedAttempts,
  getClientIp,
} from "@/lib/auth/rate-limiter";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyTotpCode, redeemRecoveryCode } from "@/lib/auth/totp";
import { decryptSecret } from "@/lib/security/encryption";

const GENERIC_ADMIN_ERROR = "Invalid credentials or insufficient access";

export async function POST(req: Request) {
  try {
    const csrfCheck = validateCsrf(req);
    if (!csrfCheck.isValid && csrfCheck.errorResponse) {
      return csrfCheck.errorResponse;
    }

    const clientIp = getClientIp(req);
    const userAgent = req.headers.get("user-agent") || "";
    const body = await req.json();
    const { email, password, twoFactorCode, recoveryCode } = body;

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json({ message: GENERIC_ADMIN_ERROR }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ message: GENERIC_ADMIN_ERROR }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(`admin:${cleanEmail}`, clientIp);
    if (rateLimit.isLocked) {
      await createAuditLog({
        actorEmail: cleanEmail,
        action: "SECURITY_LOCKOUT",
        entity: "Auth",
        afterState: { portal: "admin" },
        ipAddress: clientIp,
        userAgent,
      });
      return NextResponse.json(
        {
          message: rateLimit.message || "Too many failed attempts. Try again later.",
          code: "ACCOUNT_LOCKED",
          retryAfter: rateLimit.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user || !user.passwordHash || !user.isActive) {
      await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
      return NextResponse.json({ message: GENERIC_ADMIN_ERROR }, { status: 401 });
    }

    // Check password first before disclosing role failure, and return generic message either way
    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid || !isStaffOrAbove(user.role)) {
      await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
      await createAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "SECURITY_LOCKOUT",
        entity: "Auth",
        afterState: { portal: "admin", denied: true },
        ipAddress: clientIp,
        userAgent,
      });
      return NextResponse.json({ message: GENERIC_ADMIN_ERROR }, { status: 401 });
    }

    // Optional 2FA challenge if enabled on account
    if (user.twoFactorEnabled && user.twoFactorSecret) {
      if (recoveryCode) {
        const redemption = redeemRecoveryCode(user.recoveryCodes, recoveryCode);
        if (!redemption.isValid) {
          await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
          return NextResponse.json(
            { message: "Invalid or already-used backup recovery code." },
            { status: 401 }
          );
        }
        await prisma.user.update({
          where: { id: user.id },
          data: { recoveryCodes: redemption.updatedJson },
        });
      } else {
        if (!twoFactorCode) {
          return NextResponse.json({
            requires2FA: true,
            message: "Two-factor authentication code required.",
          });
        }
        const decryptedSecret = decryptSecret(user.twoFactorSecret);
        const totpCheck = verifyTotpCode(decryptedSecret, twoFactorCode, user.lastTotpCounter || 0);
        if (!totpCheck.isValid) {
          await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
          return NextResponse.json(
            { message: totpCheck.reason || "Invalid two-factor authentication code." },
            { status: 401 }
          );
        }
        await prisma.user.update({
          where: { id: user.id },
          data: { lastTotpCounter: totpCheck.step },
        });
      }
    }

    await resetFailedAttempts(`admin:${cleanEmail}`, clientIp);

    const sessionMaxAgeSeconds = 8 * 60 * 60;
    const loginMethod = user.twoFactorEnabled && (twoFactorCode || recoveryCode)
      ? "password_2fa"
      : "password";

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

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastActiveAt: new Date(),
        lastLoginAt: new Date(),
        lastLoginMethod: loginMethod,
      },
    });

    await createAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "LOGIN",
      entity: "User",
      entityId: user.id,
      afterState: { portal: "admin" },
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

    return attachSessionCookie(response, token, sessionMaxAgeSeconds);
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json(
      { message: "An unexpected error occurred during authentication" },
      { status: 500 }
    );
  }
}
