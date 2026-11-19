import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { generateTotpSecret, generateRecoveryCodes, generateTotpQrDataUrl } from "@/lib/auth/totp";
import { validateCsrf } from "@/lib/security/csrf";
import { verifyToken } from "@/lib/auth/jwt";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  let userEmail = "";
  let userId = "";

  // 1. Check if user has temporary setup token from login (e.g. mandatory SUPER_ADMIN setup)
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const rawToken = authHeader.substring(7).trim();
    const payload = verifyToken(rawToken);
    if (payload?.userId && payload.role === "SUPER_ADMIN_PENDING_2FA") {
      userEmail = payload.email;
      userId = payload.userId;
    }
  }

  // 2. Otherwise require standard authenticated staff/admin session
  if (!userEmail) {
    const auth = await requireAuth(req, "STAFF");
    if (auth.errorResponse) return auth.errorResponse;
    userEmail = auth.user.email;
    userId = auth.user.userId;
  }

  const { secret, otpauthUrl } = generateTotpSecret(userEmail);
  const qrCodeDataUrl = await generateTotpQrDataUrl(otpauthUrl);
  const recoveryCodes = generateRecoveryCodes(8);

  return NextResponse.json({
    success: true,
    secret,
    otpauthUrl,
    qrCodeDataUrl,
    recoveryCodes,
  });
}
