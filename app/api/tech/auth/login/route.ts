import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/auth/rate-limiter";
import {
  generateRecoveryCodes,
  generateTotpQrDataUrl,
  generateTotpSecret,
  redeemRecoveryCode,
  verifyTotpCode,
} from "@/lib/auth/totp";
import {
  TECH_SETUP_COOKIE_NAME,
  attachTechSessionCookie,
  checkTechLockout,
  createTechSession,
  decryptTechSecret,
  recordTechFailedAttempt,
  resetTechLockout,
  signTechSetupToken,
} from "@/lib/tech/auth";
import { maskIp, recordTechLog } from "@/lib/tech/logs";

const GENERIC_ERROR = "Invalid credentials or insufficient access";
const DUMMY_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8uX2T1D/bQ9xU7m9f7z4w4t2e5R9W6";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const twoFactorCode = typeof body?.twoFactorCode === "string" ? body.twoFactorCode.trim() : "";
    const recoveryCode = typeof body?.recoveryCode === "string" ? body.recoveryCode.trim() : "";

    if (!email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 400 });
    }

    const lockout = await checkTechLockout(email, ip);
    if (lockout.isLocked) {
      return NextResponse.json(
        {
          message: lockout.message || "Account temporarily locked.",
          code: "ACCOUNT_LOCKED",
          retryAfter: lockout.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    const techUser = await prisma.techUser.findUnique({ where: { email } });
    const passwordValid = techUser?.passwordHash
      ? await bcrypt.compare(password, techUser.passwordHash)
      : await bcrypt.compare(password, DUMMY_HASH).then(() => false);

    if (!techUser || !techUser.isActive || !passwordValid) {
      const failState = await recordTechFailedAttempt(email, ip);
      if (failState.isLocked) {
        return NextResponse.json(
          {
            message: "Too many failed attempts. Tech portal access locked for 15 minutes.",
            code: "ACCOUNT_LOCKED",
            retryAfter: failState.retryAfterSeconds,
          },
          { status: 429 }
        );
      }
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }

    // Mandatory 2FA enrollment on first login
    if (!techUser.twoFactorEnabled || !techUser.twoFactorSecret) {
      const { secret, otpauthUrl } = generateTotpSecret(
        techUser.email,
        "District19 Tech"
      );
      const qrCodeDataUrl = await generateTotpQrDataUrl(otpauthUrl);
      const recoveryCodes = generateRecoveryCodes(8);
      const setupToken = signTechSetupToken({
        techUserId: techUser.id,
        secret,
        recoveryCodes,
      });

      const res = NextResponse.json({
        requires2FASetup: true,
        qrCodeDataUrl,
        manualSecret: secret,
        message: "Authenticator 2FA enrollment is required before entering /tech.",
      });
      res.cookies.set(TECH_SETUP_COOKIE_NAME, setupToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 600,
      });
      return res;
    }

    // Existing 2FA verification
    if (!twoFactorCode && !recoveryCode) {
      return NextResponse.json({
        requires2FA: true,
        message: "Enter your 6-digit authenticator code or a recovery code.",
      });
    }

    let remainingRecoveryCodesCount: number | undefined;
    if (recoveryCode) {
      const redemption = redeemRecoveryCode(techUser.recoveryCodes, recoveryCode);
      if (!redemption.isValid) {
        await recordTechFailedAttempt(email, ip);
        return NextResponse.json(
          { message: "Invalid or already-used recovery code." },
          { status: 401 }
        );
      }
      remainingRecoveryCodesCount = redemption.remainingCount;
      await prisma.techUser.update({
        where: { id: techUser.id },
        data: { recoveryCodes: redemption.updatedJson },
      });
    } else {
      const secret = decryptTechSecret(techUser.twoFactorSecret);
      const totpRes = verifyTotpCode(secret, twoFactorCode, techUser.lastTotpCounter || 0);
      if (!totpRes.isValid) {
        await recordTechFailedAttempt(email, ip);
        return NextResponse.json(
          { message: totpRes.reason || "Invalid two-factor code." },
          { status: 401 }
        );
      }
      await prisma.techUser.update({
        where: { id: techUser.id },
        data: { lastTotpCounter: totpRes.step || techUser.lastTotpCounter },
      });
    }

    await resetTechLockout(email, ip);

    const { token } = await createTechSession({ techUser, req });

    await prisma.techUser.update({
      where: { id: techUser.id },
      data: {
        lastLoginAt: new Date(),
        lastLoginIp: maskIp(ip),
      },
    });

    await recordTechLog({
      level: "INFO",
      category: "auth",
      message: `Tech session started (${techUser.role}${recoveryCode ? " via recovery code" : " via 2FA"})`,
      ip,
      actorEmail: techUser.email,
      metadata: { role: techUser.role },
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: techUser.id,
        name: techUser.name,
        email: techUser.email,
        role: techUser.role,
        twoFactorEnabled: true,
        remainingRecoveryCodes: remainingRecoveryCodesCount,
      },
    });
    return attachTechSessionCookie(response, token);
  } catch (err) {
    console.error("[api/tech/auth/login] error:", err);
    return NextResponse.json(
      { message: "Authentication service error." },
      { status: 500 }
    );
  }
}
