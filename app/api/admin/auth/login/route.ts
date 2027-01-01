import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/auth/jwt";
import {
  checkRateLimit,
  recordFailedAttempt,
  resetFailedAttempts,
  getClientIp,
} from "@/lib/auth/rate-limiter";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { verifyTotpCode, redeemRecoveryCode } from "@/lib/auth/totp";
import {
  attachAdminSessionCookie,
  createAdminSession,
  decryptAdminSecret,
  hasAdminRole,
} from "@/lib/auth/admin-auth";

const GENERIC_ADMIN_ERROR = "Invalid credentials or insufficient access";

export async function POST(req: Request) {
  try {
    const csrfCheck = validateCsrf(req);
    if (!csrfCheck.isValid && csrfCheck.errorResponse) {
      return csrfCheck.errorResponse;
    }

    const clientIp = getClientIp(req);
    const userAgent = req.headers.get("user-agent") || "";
    const body = await req.json().catch(() => ({}));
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

    // Isolated AdminUser table ONLY (never accepts storefront customer User accounts)
    const adminUser = await prisma.adminUser.findUnique({ where: { email: cleanEmail } });
    if (
      !adminUser ||
      adminUser.deletedAt ||
      !adminUser.isActive ||
      adminUser.status !== "ACTIVE" ||
      !adminUser.passwordHash ||
      !hasAdminRole(adminUser.role, "MANAGER")
    ) {
      await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
      return NextResponse.json({ message: GENERIC_ADMIN_ERROR }, { status: 401 });
    }

    const isValid = await verifyPassword(password, adminUser.passwordHash);
    if (!isValid) {
      await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
      await createAuditLog({
        adminActorId: adminUser.id,
        actorEmail: adminUser.email,
        actorRole: adminUser.role,
        action: "SECURITY_LOCKOUT",
        entity: "Auth",
        afterState: { portal: "admin", invalidPassword: true },
        ipAddress: clientIp,
        userAgent,
      });
      return NextResponse.json({ message: GENERIC_ADMIN_ERROR }, { status: 401 });
    }

    if (adminUser.twoFactorEnabled && adminUser.twoFactorSecret) {
      if (recoveryCode) {
        const redemption = redeemRecoveryCode(adminUser.recoveryCodes, recoveryCode);
        if (!redemption.isValid) {
          await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
          return NextResponse.json(
            { message: "Invalid or already-used backup recovery code." },
            { status: 401 }
          );
        }
        await prisma.adminUser.update({
          where: { id: adminUser.id },
          data: { recoveryCodes: redemption.updatedJson },
        });
      } else {
        if (!twoFactorCode) {
          return NextResponse.json({
            requires2FA: true,
            message: "Two-factor authentication code required.",
          });
        }
        const decryptedSecret = decryptAdminSecret(adminUser.twoFactorSecret);
        const totpCheck = verifyTotpCode(
          decryptedSecret,
          twoFactorCode,
          adminUser.lastTotpCounter || 0
        );
        if (!totpCheck.isValid) {
          await recordFailedAttempt(`admin:${cleanEmail}`, clientIp);
          return NextResponse.json(
            { message: totpCheck.reason || "Invalid two-factor authentication code." },
            { status: 401 }
          );
        }
        await prisma.adminUser.update({
          where: { id: adminUser.id },
          data: { lastTotpCounter: totpCheck.step || adminUser.lastTotpCounter },
        });
      }
    }

    await resetFailedAttempts(`admin:${cleanEmail}`, clientIp);

    const loginMethod =
      adminUser.twoFactorEnabled && (twoFactorCode || recoveryCode)
        ? "password_2fa"
        : "password";

    const { token } = await createAdminSession({
      adminUser: {
        id: adminUser.id,
        email: adminUser.email,
        name: adminUser.name,
        role: adminUser.role,
        tokenVersion: adminUser.tokenVersion,
      },
      req,
      loginMethod,
    });

    await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: {
        lastActiveAt: new Date(),
        lastLoginAt: new Date(),
        lastLoginMethod: loginMethod,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await createAuditLog({
      adminActorId: adminUser.id,
      actorEmail: adminUser.email,
      actorRole: adminUser.role,
      action: "LOGIN",
      entity: "AdminUser",
      entityId: adminUser.id,
      afterState: { portal: "admin", method: loginMethod },
      ipAddress: clientIp,
      userAgent,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
        phone: adminUser.phone,
        twoFactorEnabled: adminUser.twoFactorEnabled,
      },
    });

    return attachAdminSessionCookie(response, token);
  } catch (error) {
    console.error("[api/admin/auth/login] error:", error);
    return NextResponse.json(
      { message: "An unexpected error occurred during authentication" },
      { status: 500 }
    );
  }
}
