import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";
import {
  ADMIN_SETUP_COOKIE_NAME,
  encryptAdminSecret,
  extractAdminCookieFromRequest,
  requireManagerAccess,
  verifyAdminSetupToken,
} from "@/lib/auth/admin-auth";
import { formatRecoveryCodesForStorage, verifyTotpCode } from "@/lib/auth/totp";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const { code } = body;

    if (!code || typeof code !== "string") {
      return NextResponse.json(
        { message: "6-digit verification code is required." },
        { status: 400 }
      );
    }

    const setupToken = extractAdminCookieFromRequest(req, ADMIN_SETUP_COOKIE_NAME);
    if (!setupToken) {
      return NextResponse.json(
        { message: "2FA setup session expired. Please initiate setup again." },
        { status: 400 }
      );
    }

    const payload = verifyAdminSetupToken(setupToken);
    if (!payload || payload.adminUserId !== auth.user.adminUserId) {
      return NextResponse.json(
        { message: "Invalid 2FA setup token. Please restart setup." },
        { status: 403 }
      );
    }

    const verification = verifyTotpCode(payload.secret, code);
    if (!verification.isValid) {
      return NextResponse.json(
        { message: verification.reason || "Invalid 6-digit code. Ensure your device clock is synchronized." },
        { status: 400 }
      );
    }

    const encryptedSecret = encryptAdminSecret(payload.secret);
    const recoveryCodesJson = formatRecoveryCodesForStorage(payload.recoveryCodes);

    await prisma.adminUser.update({
      where: { id: auth.user.adminUserId },
      data: {
        twoFactorEnabled: true,
        twoFactorSecret: encryptedSecret,
        recoveryCodes: recoveryCodesJson,
        lastTotpCounter: verification.step ?? 0,
      },
    });

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "AdminUser",
      entityId: auth.user.adminUserId,
      afterState: { twoFactorEnabled: true },
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
    });

    const response = NextResponse.json({
      success: true,
      message: "Two-factor authentication is now enabled for your admin account.",
    });

    response.cookies.set(ADMIN_SETUP_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("Admin 2FA verify error:", error);
    return NextResponse.json(
      { message: "Failed to verify and enable 2FA." },
      { status: 500 }
    );
  }
}
