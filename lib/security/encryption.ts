import crypto from "crypto";

function getMasterEncryptionKey(): Buffer {
  const isProduction = process.env.NODE_ENV === "production";
  const explicitKey = process.env.ENCRYPTION_KEY;

  if (isProduction) {
    if (!explicitKey || explicitKey.trim().length < 32) {
      throw new Error(
        "FATAL SECURITY VIOLATION: ENCRYPTION_KEY environment variable (minimum 32 characters) is mandatory in production. Key derivation from JWT_SECRET or default fallback is strictly forbidden."
      );
    }
    return crypto.createHash("sha256").update(explicitKey.trim()).digest();
  }

  // Non-production (dev/test): use ENCRYPTION_KEY if present, else distinct non-prod secret (never JWT_SECRET)
  const devKey = explicitKey || "district19-aes256-gcm-master-key-2026-safe-dev-do-not-use-in-prod";
  return crypto.createHash("sha256").update(devKey).digest();
}

const ENCRYPTION_KEY = getMasterEncryptionKey();

/**
 * Encrypt a plaintext secret (such as a Base32 TOTP secret) with AES-256-GCM.
 * Output format: "ivHex:tagHex:encryptedHex"
 */
export function encryptSecret(plaintext: string): string {
  if (!plaintext) return "";
  const iv = crypto.randomBytes(12); // Standard 12-byte IV for GCM
  const cipher = crypto.createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

/**
 * Decrypt an AES-256-GCM encrypted secret.
 * Handles legacy unencrypted strings gracefully for backward compatibility.
 */
export function decryptSecret(encrypted: string): string {
  if (!encrypted) return "";
  const parts = encrypted.split(":");
  if (parts.length !== 3) {
    // If not in iv:tag:data format, return raw string (legacy / unencrypted fallback)
    return encrypted;
  }

  try {
    const [ivHex, tagHex, contentHex] = parts;
    const decipher = crypto.createDecipheriv("aes-256-gcm", ENCRYPTION_KEY, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    let decrypted = decipher.update(contentHex, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (err) {
    console.error("Failed to decrypt secret:", err);
    throw new Error("Decryption error: Invalid encryption key or corrupted ciphertext.");
  }
}
