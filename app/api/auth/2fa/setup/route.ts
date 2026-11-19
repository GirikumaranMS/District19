import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { generateTotpSecret, generateRecoveryCodes } from "@/lib/auth/totp";
import { validateCsrf } from "@/lib/security/csrf";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "STAFF");
  if (auth.errorResponse) return auth.errorResponse;

  const { secret, otpauthUrl } = generateTotpSecret(auth.user.email);
  const recoveryCodes = generateRecoveryCodes(8);

  return NextResponse.json({
    secret,
    otpauthUrl,
    recoveryCodes,
  });
}
