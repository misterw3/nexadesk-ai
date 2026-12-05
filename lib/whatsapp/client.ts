import type { WhatsAppPhoneNumberInfo } from "@/lib/whatsapp/types";

const GRAPH_API_BASE = "https://graph.facebook.com/v21.0";
const DEFAULT_TIMEOUT_MS = 12_000;

export class WhatsAppApiError extends Error {
  statusCode?: number;
  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = "WhatsAppApiError";
    this.statusCode = statusCode;
  }
}

async function callGraphApi<T>(
  path: string,
  accessToken: string,
  options?: { method?: "GET" | "POST"; body?: Record<string, unknown> }
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(`${GRAPH_API_BASE}${path}`, {
      method: options?.method ?? "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const data = (await res.json()) as T & {
      error?: { message?: string; code?: number };
    };
    clearTimeout(timer);

    if (!res.ok || data?.error) {
      throw new WhatsAppApiError(
        data?.error?.message || `Meta Graph API error (HTTP ${res.status})`,
        res.status
      );
    }

    return data;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof WhatsAppApiError) throw err;
    throw new WhatsAppApiError(
      err instanceof Error ? err.message : "Meta Graph API network error"
    );
  }
}

export async function getWhatsAppPhoneNumberInfo(
  phoneNumberId: string,
  accessToken: string
): Promise<WhatsAppPhoneNumberInfo> {
  return callGraphApi<WhatsAppPhoneNumberInfo>(
    `/${encodeURIComponent(phoneNumberId)}?fields=id,display_phone_number,verified_name,quality_rating`,
    accessToken
  );
}

export async function sendWhatsAppTextMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
}): Promise<{ messageId: string | null }> {
  const res = await callGraphApi<{
    messages?: Array<{ id: string }>;
  }>(`/${encodeURIComponent(params.phoneNumberId)}/messages`, params.accessToken, {
    method: "POST",
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: params.to,
      type: "text",
      text: {
        preview_url: false,
        body: params.text.slice(0, 4090),
      },
    },
  });

  return { messageId: res.messages?.[0]?.id ?? null };
}

export async function markWhatsAppMessageRead(params: {
  phoneNumberId: string;
  accessToken: string;
  messageId: string;
}): Promise<void> {
  try {
    await callGraphApi(
      `/${encodeURIComponent(params.phoneNumberId)}/messages`,
      params.accessToken,
      {
        method: "POST",
        body: {
          messaging_product: "whatsapp",
          status: "read",
          message_id: params.messageId,
        },
      }
    );
  } catch {
    // Marking read is non-fatal
  }
}
