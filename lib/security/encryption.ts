import crypto from "crypto";

const rawKey = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || "district19-aes256-gcm-master-key-2026-safe-dev";
// Derive a 32-byte (256-bit) key using SHA-256
const ENCRYPTION_KEY = crypto.createHash("sha256").update(rawKey).digest();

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
