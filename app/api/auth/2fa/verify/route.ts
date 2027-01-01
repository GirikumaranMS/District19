import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { verifyPassword } from "@/lib/auth/jwt";
import { verifyTotpCode, formatRecoveryCodesForStorage } from "@/lib/auth/totp";
import { encryptSecret } from "@/lib/security/encryption";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getCookieValue, verifyOAuthCookieToken } from "@/lib/auth/oauth";

const TWO_FACTOR_SETUP_COOKIE = "d19_2fa_setup";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => ({}));
  const { token, password } = body as {
    token?: string;
    password?: string;
  };

  if (!token) {
    return NextResponse.json(
      { message: "6-digit verification code is required" },
      { status: 400 }
    );
  }

  const setupCookie = getCookieValue(req, TWO_FACTOR_SETUP_COOKIE);
  const setupPayload = verifyOAuthCookieToken<{
    userId: string;
    secret: string;
    recoveryCodes: string[];
  }>(setupCookie);

  if (!setupPayload || setupPayload.userId !== auth.user.userId || !setupPayload.secret) {
    return NextResponse.json(
      { message: "Two-factor setup session expired. Please restart 2FA setup." },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: auth.user.userId },
    select: { passwordHash: true, twoFactorEnabled: true },
  });

  if (!dbUser || dbUser.twoFactorEnabled) {
    return NextResponse.json(
      { message: "Two-factor authentication is already enabled on this account." },
      { status: 409 }
    );
  }

  if (dbUser.passwordHash && password) {
    const validPass = await verifyPassword(password, dbUser.passwordHash);
    if (!validPass) {
      return NextResponse.json({ message: "Invalid current password." }, { status: 401 });
    }
  }

  const result = verifyTotpCode(setupPayload.secret, token, 0);
  if (!result.isValid) {
    return NextResponse.json(
      {
        message:
          result.reason ||
          "Invalid verification code. Please check your authenticator app and try again.",
      },
      { status: 400 }
    );
  }

  const encryptedSecret = encryptSecret(setupPayload.secret);
  const storedRecoveryJson = formatRecoveryCodesForStorage(setupPayload.recoveryCodes);

  await prisma.user.update({
    where: { id: auth.user.userId },
    data: {
      twoFactorEnabled: true,
      twoFactorSecret: encryptedSecret,
      recoveryCodes: storedRecoveryJson,
      lastTotpCounter: result.step || Math.floor(Date.now() / 1000 / 30),
    },
  });

  await createAuditLog({
    actorId: auth.user.userId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "User",
    entityId: auth.user.userId,
    afterState: { twoFactorEnabled: true, recoveryCodesConfigured: true },
    userAgent: req.headers.get("user-agent") || undefined,
  });

  const response = NextResponse.json({
    success: true,
    message: "Two-factor authentication enabled successfully.",
  });
  response.cookies.delete(TWO_FACTOR_SETUP_COOKIE);
  return response;
}
