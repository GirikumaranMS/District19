import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { generateTotpSecret, generateRecoveryCodes, generateTotpQrDataUrl } from "@/lib/auth/totp";
import { validateCsrf } from "@/lib/security/csrf";
import { signOAuthCookieToken } from "@/lib/auth/oauth";

const TWO_FACTOR_SETUP_COOKIE = "d19_2fa_setup";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const { secret, otpauthUrl } = generateTotpSecret(auth.user.email);
  const qrCodeDataUrl = await generateTotpQrDataUrl(otpauthUrl);
  const recoveryCodes = generateRecoveryCodes(8);

  const setupToken = signOAuthCookieToken(
    {
      userId: auth.user.userId,
      secret,
      recoveryCodes,
    },
    "10m"
  );

  const response = NextResponse.json({
    success: true,
    secret,
    otpauthUrl,
    qrCodeDataUrl,
    recoveryCodes,
  });

  response.cookies.set(TWO_FACTOR_SETUP_COOKIE, setupToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
