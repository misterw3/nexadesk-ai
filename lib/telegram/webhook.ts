import type { TelegramUpdate } from "@/lib/telegram/types";

export interface NormalizedTelegramInbound {
  updateId: number;
  chatId: string;
  messageId: number;
  telegramUserId: string;
  telegramUsername: string | null;
  displayName: string;
  kind: "text" | "start_command" | "unsupported";
  text: string;
  unsupportedType?: string;
}

export function buildTelegramWebhookUrl(
  baseUrl: string,
  connectionId: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/api/webhooks/telegram/${connectionId}`;
}

export function normalizeTelegramUpdate(
  update: TelegramUpdate
): NormalizedTelegramInbound | null {
  const msg = update.message;
  if (!msg || !msg.from || msg.from.is_bot) {
    return null;
  }

  const displayName = [msg.from.first_name, msg.from.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  const base = {
    updateId: update.update_id,
    chatId: String(msg.chat.id),
    messageId: msg.message_id,
    telegramUserId: String(msg.from.id),
    telegramUsername: msg.from.username ?? null,
    displayName: displayName || msg.from.username || `Telegram User ${msg.from.id}`,
  };

  if (typeof msg.text === "string" && msg.text.trim().length > 0) {
    const trimmed = msg.text.trim();
    if (trimmed === "/start" || trimmed.startsWith("/start ")) {
      return { ...base, kind: "start_command", text: trimmed };
    }
    return { ...base, kind: "text", text: trimmed };
  }

  // Architecture prepared for future photo / document extraction
  let unsupportedType = "media";
  if (msg.photo) unsupportedType = "photo";
  else if (msg.document) unsupportedType = "document";
  else if (msg.voice) unsupportedType = "voice";
  else if (msg.sticker) unsupportedType = "sticker";

  return {
    ...base,
    kind: "unsupported",
    text: msg.caption?.trim() || "",
    unsupportedType,
  };
}
