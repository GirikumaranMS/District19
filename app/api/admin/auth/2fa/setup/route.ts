import { NextResponse } from "next/server";
import { validateCsrf } from "@/lib/security/csrf";
import {
  ADMIN_SETUP_COOKIE_NAME,
  requireManagerAccess,
  signAdminSetupToken,
} from "@/lib/auth/admin-auth";
import {
  generateRecoveryCodes,
  generateTotpQrDataUrl,
  generateTotpSecret,
} from "@/lib/auth/totp";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireManagerAccess(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { secret, otpauthUrl } = generateTotpSecret(auth.user.email, "District19 Admin");
    const qrDataUrl = await generateTotpQrDataUrl(otpauthUrl);
    const recoveryCodes = generateRecoveryCodes(8);

    const setupToken = signAdminSetupToken({
      adminUserId: auth.user.adminUserId,
      secret,
      recoveryCodes,
    });

    const response = NextResponse.json({
      secret,
      qrDataUrl,
      recoveryCodes,
      message: "Scan this QR code with your authenticator app and enter the 6-digit code to enable 2FA.",
    });

    response.cookies.set(ADMIN_SETUP_COOKIE_NAME, setupToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });

    return response;
  } catch (error) {
    console.error("Admin 2FA setup error:", error);
    return NextResponse.json({ message: "Failed to initiate 2FA setup." }, { status: 500 });
  }
}
