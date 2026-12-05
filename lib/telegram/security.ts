import { sha256Hex, timingSafeEqualString } from "@/lib/security/encryption";

const BOT_TOKEN_REGEX = /^\d+:[A-Za-z0-9_-]{20,}$/;

export function isValidBotTokenFormat(token: string): boolean {
  return BOT_TOKEN_REGEX.test(token.trim());
}

/**
 * Verifies the incoming X-Telegram-Bot-Api-Secret-Token header against
 * the stored SHA-256 hash in constant time.
 */
export function verifyTelegramWebhookSecret(
  headerToken: string | null,
  storedSecretHash: string
): boolean {
  if (!headerToken || !storedSecretHash) {
    return false;
  }
  const incomingHash = sha256Hex(headerToken);
  return timingSafeEqualString(incomingHash, storedSecretHash);
}

/**
 * Masks a bot token for safe diagnostic output (never log raw tokens).
 */
export function maskBotToken(token: string): string {
  const parts = token.split(":");
  if (parts.length !== 2) return "***";
  return `${parts[0]}:****${parts[1].slice(-4)}`;
}
