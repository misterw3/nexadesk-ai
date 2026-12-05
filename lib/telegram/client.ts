import type {
  TelegramApiResponse,
  TelegramBotInfo,
  TelegramMessage,
} from "@/lib/telegram/types";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const DEFAULT_TIMEOUT_MS = 12_000;

export class TelegramApiError extends Error {
  statusCode?: number;
  retryAfter?: number;

  constructor(message: string, statusCode?: number, retryAfter?: number) {
    super(message);
    this.name = "TelegramApiError";
    this.statusCode = statusCode;
    this.retryAfter = retryAfter;
  }
}

async function callTelegramApi<T>(
  botToken: string,
  method: string,
  payload?: Record<string, unknown>,
  retries = 2
): Promise<T> {
  const url = `${TELEGRAM_API_BASE}/bot${botToken}/${method}`;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: payload ? "POST" : "GET",
        headers: payload ? { "Content-Type": "application/json" } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
        signal: controller.signal,
      });

      const data = (await res.json()) as TelegramApiResponse<T>;
      clearTimeout(timer);

      if (data.ok && data.result !== undefined) {
        return data.result;
      }

      const retryAfter = data.parameters?.retry_after;
      const isTransient = res.status === 429 || res.status >= 500;

      if (isTransient && attempt < retries) {
        const waitMs = Math.min((retryAfter ?? 1) * 1000, 4000);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      throw new TelegramApiError(
        data.description || `Telegram API error (${res.status})`,
        data.error_code ?? res.status,
        retryAfter
      );
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof TelegramApiError) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
      throw new TelegramApiError(
        err instanceof Error ? err.message : "Telegram API network error"
      );
    }
  }

  throw new TelegramApiError("Telegram API request exhausted retries");
}

export async function getTelegramBotInfo(
  botToken: string
): Promise<TelegramBotInfo> {
  return callTelegramApi<TelegramBotInfo>(botToken, "getMe");
}

export async function registerTelegramWebhook(params: {
  botToken: string;
  webhookUrl: string;
  secretToken: string;
}): Promise<boolean> {
  return callTelegramApi<boolean>(params.botToken, "setWebhook", {
    url: params.webhookUrl,
    secret_token: params.secretToken,
    allowed_updates: ["message"],
    drop_pending_updates: false,
  });
}

export async function removeTelegramWebhook(botToken: string): Promise<boolean> {
  return callTelegramApi<boolean>(botToken, "deleteWebhook", {
    drop_pending_updates: false,
  });
}

export async function sendTelegramMessage(params: {
  botToken: string;
  chatId: string | number;
  text: string;
  replyToMessageId?: number;
}): Promise<TelegramMessage> {
  // Telegram limit is 4096 characters per message
  const safeText = params.text.slice(0, 4090);
  return callTelegramApi<TelegramMessage>(params.botToken, "sendMessage", {
    chat_id: params.chatId,
    text: safeText,
    ...(params.replyToMessageId
      ? { reply_to_message_id: params.replyToMessageId }
      : {}),
  });
}

export async function sendTelegramTypingAction(
  botToken: string,
  chatId: string | number
): Promise<void> {
  try {
    await callTelegramApi<boolean>(botToken, "sendChatAction", {
      chat_id: chatId,
      action: "typing",
    });
  } catch {
    // Typing indicator failure is non-fatal
  }
}
