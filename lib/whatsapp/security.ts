import crypto from "crypto";
import { sha256Hex, timingSafeEqualString } from "@/lib/security/encryption";

/**
 * Verifies Meta webhook GET challenge verify_token against the stored SHA-256 hash.
 */
export function verifyWhatsAppVerifyToken(
  incomingToken: string | null,
  storedHash: string
): boolean {
  if (!incomingToken || !storedHash) return false;
  return timingSafeEqualString(sha256Hex(incomingToken), storedHash);
}

/**
 * Verifies Meta X-Hub-Signature-256 header using HMAC-SHA256 with the app secret.
 * Format: "sha256=<hex>"
 */
export function verifyWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader || !appSecret) return false;
  if (!signatureHeader.startsWith("sha256=")) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");

  return timingSafeEqualString(expected, signatureHeader);
}

export function buildWhatsAppWebhookUrl(
  baseUrl: string,
  connectionId: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/api/webhooks/whatsapp/${connectionId}`;
}
