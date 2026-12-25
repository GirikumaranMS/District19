import crypto from "crypto";
import jwt from "jsonwebtoken";
import { normalizePhoneDigits } from "@/lib/auth/claim-guest-orders";

const rawOtpSecret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && (!rawOtpSecret || rawOtpSecret.length < 32)) {
  throw new Error("FATAL: NEXTAUTH_SECRET must be set (>= 32 chars) in production.");
}
export const OTP_SECRET =
  rawOtpSecret || "district19-streetwear-super-secret-jwt-key-2026-fallback-dev";

export function hashOtpValue(val: string): string {
  return crypto.createHmac("sha256", OTP_SECRET).update(val).digest("hex");
}

export function verifyGuestOtpCookie(req: Request, phone?: string | null): boolean {
  const digits = normalizePhoneDigits(phone);
  if (digits.length !== 10) return false;

  const cookieHeader = req.headers.get("cookie") || "";
  const match = cookieHeader.match(/(?:^|;\s*)d19_guest_otp=([^;]+)/);
  if (!match) return false;

  try {
    const decoded = jwt.verify(decodeURIComponent(match[1]), OTP_SECRET) as {
      phoneHash?: string;
      purpose?: string;
    };
    return (
      decoded.purpose === "guest_checkout" &&
      decoded.phoneHash === hashOtpValue(`phone:${digits}`)
    );
  } catch {
    return false;
  }
}
