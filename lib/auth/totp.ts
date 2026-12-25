import crypto from "crypto";
import QRCode from "qrcode";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

function base32Decode(base32: string): Buffer {
  const clean = base32.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;

    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generate a new TOTP secret (Base32 format, 20 bytes entropy)
 */
export function generateTotpSecret(email: string, issuer: string = "District19"): {
  secret: string;
  otpauthUrl: string;
} {
  const randomBytes = crypto.randomBytes(20);
  const secret = base32Encode(randomBytes);
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedEmail = encodeURIComponent(email);
  const otpauthUrl = `otpauth://totp/${encodedIssuer}:${encodedEmail}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;

  return { secret, otpauthUrl };
}

/**
 * Generate a Data URL QR Code image from an otpauth URL for instant camera scanning
 */
export async function generateTotpQrDataUrl(otpauthUrl: string): Promise<string> {
  return QRCode.toDataURL(otpauthUrl, {
    width: 256,
    margin: 2,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

/**
 * Compute 6-digit TOTP code for a specific counter step
 */
function getHotpCode(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac("sha1", key);
  hmac.update(buffer);
  const digest = hmac.digest();

  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  const otp = binary % 1000000;
  return otp.toString().padStart(6, "0");
}

export interface TotpVerificationResult {
  isValid: boolean;
  step?: number;
  reason?: string;
}

/**
 * Verify a 6-digit TOTP code with time-step drift tolerance (+/- 1 period = 30 seconds)
 * and anti-replay protection.
 */
export function verifyTotpCode(
  secret: string,
  token: string,
  lastUsedStep: number = 0,
  window: number = 1
): TotpVerificationResult {
  const cleanToken = typeof token === "string" ? token.trim() : "";
  if (!secret || !cleanToken || Buffer.byteLength(cleanToken, "utf8") !== 6 || !/^\d{6}$/.test(cleanToken)) {
    return { isValid: false, reason: "Code must be exactly 6 digits." };
  }

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const tokenBuf = Buffer.from(cleanToken, "utf8");

  for (let offset = -window; offset <= window; offset++) {
    const candidateStep = currentStep + offset;
    const candidate = getHotpCode(secret, candidateStep);
    const candBuf = Buffer.from(candidate, "utf8");

    if (candBuf.length === tokenBuf.length && crypto.timingSafeEqual(candBuf, tokenBuf)) {
      // Anti-Replay check: if the step is <= lastUsedStep, reject
      if (candidateStep <= lastUsedStep) {
        return {
          isValid: false,
          reason: "This 2FA code was already used. Please wait for your authenticator app to generate the next code.",
        };
      }
      return { isValid: true, step: candidateStep };
    }
  }

  return { isValid: false, reason: "Invalid two-factor code." };
}

/**
 * Generate 8 backup recovery codes (each 8 alphanumeric characters, formatted XXXX-XXXX)
 */
export function generateRecoveryCodes(count: number = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const part1 = crypto.randomBytes(2).toString("hex").toUpperCase();
    const part2 = crypto.randomBytes(2).toString("hex").toUpperCase();
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

export function hashRecoveryCode(code: string): string {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return crypto.createHash("sha256").update(clean).digest("hex");
}

export interface StoredRecoveryCode {
  hash: string;
  used: boolean;
  usedAt?: string | null;
}

export function formatRecoveryCodesForStorage(plainCodes: string[]): string {
  const stored: StoredRecoveryCode[] = plainCodes.map((c) => ({
    hash: hashRecoveryCode(c),
    used: false,
    usedAt: null,
  }));
  return JSON.stringify(stored);
}

/**
 * Validate and single-use redeem a backup recovery code
 */
export function redeemRecoveryCode(
  storedJson: string | null | undefined,
  inputCode: string
): { isValid: boolean; updatedJson?: string; remainingCount?: number } {
  if (!storedJson || !inputCode) {
    return { isValid: false };
  }

  try {
    const codes: StoredRecoveryCode[] = JSON.parse(storedJson);
    const inputHash = hashRecoveryCode(inputCode);

    const matchIdx = codes.findIndex((c) => c.hash === inputHash && !c.used);
    if (matchIdx === -1) {
      return { isValid: false };
    }

    // Mark as single-use redeemed
    codes[matchIdx].used = true;
    codes[matchIdx].usedAt = new Date().toISOString();

    const remainingCount = codes.filter((c) => !c.used).length;

    return {
      isValid: true,
      updatedJson: JSON.stringify(codes),
      remainingCount,
    };
  } catch (err) {
    console.error("Failed to parse stored recovery codes:", err);
    return { isValid: false };
  }
}
