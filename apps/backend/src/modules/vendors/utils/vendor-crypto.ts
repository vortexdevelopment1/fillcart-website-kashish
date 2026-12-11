import crypto from "node:crypto";

/**
 * Computes a deterministic keyed HMAC-SHA256 digest for vendor KYC identifiers
 * (e.g. PAN, Aadhaar) so duplicates can be detected without storing plaintext.
 */
export function hmacVendorDigest(secret: string, purpose: string, value: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${purpose}:${value}`)
    .digest("hex");
}

/**
 * Encrypts sensitive vendor secrets (such as bank account numbers) using AES-256-GCM.
 */
export function encryptVendorSecret(secret: string, plainText: string): string {
  const key = crypto.createHash("sha256").update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}
