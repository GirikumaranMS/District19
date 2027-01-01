import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/auth/rate-limiter";
import {
  formatRecoveryCodesForStorage,
  verifyTotpCode,
} from "@/lib/auth/totp";
import {
  TECH_SETUP_COOKIE_NAME,
  attachTechSessionCookie,
  createTechSession,
  encryptTechSecret,
  extractTechCookieFromRequest,
  getActiveTechSession,
  recordTechFailedAttempt,
  resetTechLockout,
  verifyTechSetupToken,
} from "@/lib/tech/auth";
import { maskIp, recordTechLog } from "@/lib/tech/logs";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const body = await req.json().catch(() => null);
    const code = typeof body?.code === "string" ? body.code.trim() : "";

    const setupRaw = extractTechCookieFromRequest(req, TECH_SETUP_COOKIE_NAME);
    const setupPayload = setupRaw ? verifyTechSetupToken(setupRaw) : null;
    const active = setupPayload ? { user: null } : await getActiveTechSession(req);

    const techUserId = setupPayload?.techUserId || active.user?.id;
    if (!setupPayload || !techUserId) {
      return NextResponse.json(
        { message: "2FA enrollment session expired. Sign in again to generate a fresh QR code." },
        { status: 401 }
      );
    }

    const techUser = await prisma.techUser.findUnique({ where: { id: techUserId } });
    if (!techUser || !techUser.isActive) {
      return NextResponse.json({ message: "Tech account is unavailable." }, { status: 401 });
    }

    const totpCheck = verifyTotpCode(setupPayload.secret, code, 0);
    if (!totpCheck.isValid) {
      await recordTechFailedAttempt(techUser.email, ip);
      return NextResponse.json(
        { message: totpCheck.reason || "Invalid 6-digit authenticator code." },
        { status: 400 }
      );
    }

    await prisma.techUser.update({
      where: { id: techUser.id },
      data: {
        twoFactorSecret: encryptTechSecret(setupPayload.secret),
        twoFactorEnabled: true,
        lastTotpCounter: totpCheck.step || 0,
        recoveryCodes: formatRecoveryCodesForStorage(setupPayload.recoveryCodes),
        lastLoginAt: new Date(),
        lastLoginIp: maskIp(ip),
      },
    });

    await resetTechLockout(techUser.email, ip);

    const { token } = await createTechSession({ techUser, req });

    await recordTechLog({
      level: "SECURITY",
      category: "auth",
      message: `Authenticator 2FA enrolled for tech account (${techUser.role})`,
      ip,
      actorEmail: techUser.email,
      metadata: { role: techUser.role },
    });

    const response = NextResponse.json({
      success: true,
      recoveryCodes: setupPayload.recoveryCodes,
      user: {
        id: techUser.id,
        name: techUser.name,
        email: techUser.email,
        role: techUser.role,
        twoFactorEnabled: true,
        remainingRecoveryCodes: setupPayload.recoveryCodes.length,
      },
    });

    response.cookies.set(TECH_SETUP_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return attachTechSessionCookie(response, token);
  } catch (err) {
    console.error("[api/tech/auth/enroll-2fa] error:", err);
    return NextResponse.json({ message: "Could not complete 2FA enrollment." }, { status: 500 });
  }
}
