import { createAdminClient } from "@/lib/supabase/server";
import {
  decryptSecret,
  encryptSecret,
  generateWebhookSecret,
  sha256Hex,
} from "@/lib/security/encryption";
import {
  getTelegramBotInfo,
  registerTelegramWebhook,
  removeTelegramWebhook,
  sendTelegramMessage,
  sendTelegramTypingAction,
} from "@/lib/telegram/client";
import { verifyTelegramWebhookSecret } from "@/lib/telegram/security";
import {
  buildTelegramWebhookUrl,
  normalizeTelegramUpdate,
} from "@/lib/telegram/webhook";
import type { TelegramUpdate } from "@/lib/telegram/types";
import { generateAssistantReply } from "@/services/chatbot.service";
import {
  enforceMonthlyConversationLimit,
  enforceTelegramConnectionLimit,
} from "@/services/subscription.service";
import { getServerEnv } from "@/lib/env";

export async function connectTelegramBot(params: {
  organizationId: string;
  chatbotId: string;
  botToken: string;
}) {
  const limitCheck = await enforceTelegramConnectionLimit(params.organizationId);
  if (!limitCheck.allowed) {
    throw new Error(limitCheck.reason);
  }

  const env = getServerEnv();
  if (!env.ENCRYPTION_KEY) {
    throw new Error(
      "ENCRYPTION_KEY is not configured on the server. Set a 32+ char secret before connecting Telegram bots."
    );
  }
  if (!env.TELEGRAM_WEBHOOK_BASE_URL || !env.TELEGRAM_WEBHOOK_BASE_URL.startsWith("https://")) {
    throw new Error(
      "TELEGRAM_WEBHOOK_BASE_URL must be configured with an HTTPS URL (Telegram requires HTTPS webhooks)."
    );
  }

  // 1. Verify chatbot belongs to this organization
  const admin = createAdminClient();
  const { data: chatbot } = await admin
    .from("chatbots")
    .select("id")
    .eq("id", params.chatbotId)
    .eq("organization_id", params.organizationId)
    .maybeSingle();

  if (!chatbot) {
    throw new Error("Chatbot not found in this organization.");
  }

  // 2. Validate bot token via official Telegram getMe
  const botInfo = await getTelegramBotInfo(params.botToken);

  // 3. Encrypt token & generate webhook secret
  const encryptedToken = encryptSecret(params.botToken);
  const rawWebhookSecret = generateWebhookSecret(32);
  const webhookSecretHash = sha256Hex(rawWebhookSecret);

  const connectionId = crypto.randomUUID();
  const webhookUrl = buildTelegramWebhookUrl(
    env.TELEGRAM_WEBHOOK_BASE_URL,
    connectionId
  );

  // 4. Register webhook with Telegram
  await registerTelegramWebhook({
    botToken: params.botToken,
    webhookUrl,
    secretToken: rawWebhookSecret,
  });

  // 5. Persist connection (never return encrypted_bot_token)
  const { data: connection, error } = await admin
    .from("telegram_connections")
    .upsert(
      {
        id: connectionId,
        organization_id: params.organizationId,
        chatbot_id: params.chatbotId,
        bot_id: String(botInfo.id),
        bot_username: botInfo.username,
        bot_display_name: botInfo.first_name,
        encrypted_bot_token: encryptedToken,
        webhook_secret_hash: webhookSecretHash,
        webhook_url: webhookUrl,
        status: "connected",
        last_error: null,
        connected_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,bot_id" }
    )
    .select(
      "id, organization_id, chatbot_id, bot_id, bot_username, bot_display_name, webhook_url, status, last_error, connected_at, created_at, updated_at"
    )
    .single();

  if (error || !connection) {
    throw new Error(error?.message || "Failed to save Telegram connection");
  }

  return connection;
}

export async function disconnectTelegramBot(params: {
  organizationId: string;
  connectionId: string;
}): Promise<void> {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("telegram_connections")
    .select("id, encrypted_bot_token")
    .eq("id", params.connectionId)
    .eq("organization_id", params.organizationId)
    .maybeSingle();

  if (!conn) {
    throw new Error("Telegram connection not found.");
  }

  try {
    const botToken = decryptSecret(conn.encrypted_bot_token);
    await removeTelegramWebhook(botToken);
  } catch {
    // Still disconnect locally even if token was revoked in BotFather
  }

  await admin
    .from("telegram_connections")
    .delete()
    .eq("id", params.connectionId)
    .eq("organization_id", params.organizationId);
}

export async function processTelegramWebhookUpdate(params: {
  connectionId: string;
  secretHeader: string | null;
  update: TelegramUpdate;
}): Promise<{ ok: boolean; status: string; httpStatus: number }> {
  const admin = createAdminClient();

  // 1. Resolve connection & organization
  const { data: conn } = await admin
    .from("telegram_connections")
    .select(
      "id, organization_id, chatbot_id, encrypted_bot_token, webhook_secret_hash, status"
    )
    .eq("id", params.connectionId)
    .maybeSingle();

  if (!conn || conn.status !== "connected") {
    return { ok: false, status: "connection_not_found", httpStatus: 404 };
  }

  // 2. Verify X-Telegram-Bot-Api-Secret-Token
  if (!verifyTelegramWebhookSecret(params.secretHeader, conn.webhook_secret_hash)) {
    return { ok: false, status: "invalid_secret_token", httpStatus: 401 };
  }

  const orgId = conn.organization_id;

  // 3. Idempotent deduplication on (connection_id, update_id)
  const { error: dedupErr } = await admin.from("telegram_updates").insert({
    organization_id: orgId,
    connection_id: conn.id,
    update_id: params.update.update_id,
    payload: params.update as unknown as Record<string, unknown>,
    status: "received",
  });

  if (dedupErr) {
    if (dedupErr.code === "23505") {
      return { ok: true, status: "duplicate_ignored", httpStatus: 200 };
    }
    return { ok: false, status: "dedup_error", httpStatus: 500 };
  }

  const normalized = normalizeTelegramUpdate(params.update);
  if (!normalized) {
    await admin
      .from("telegram_updates")
      .update({ status: "ignored", processed_at: new Date().toISOString() })
      .eq("connection_id", conn.id)
      .eq("update_id", params.update.update_id);
    return { ok: true, status: "non_message_ignored", httpStatus: 200 };
  }

  const botToken = decryptSecret(conn.encrypted_bot_token);

  try {
    // 4. Upsert Contact by telegram_user_id scoped to orgId
    let contactId: string;
    const { data: existingContact } = await admin
      .from("contacts")
      .select("id")
      .eq("organization_id", orgId)
      .eq("telegram_user_id", normalized.telegramUserId)
      .maybeSingle();

    if (existingContact) {
      contactId = existingContact.id;
    } else {
      const { data: created, error: cErr } = await admin
        .from("contacts")
        .insert({
          organization_id: orgId,
          full_name: normalized.displayName,
          telegram_user_id: normalized.telegramUserId,
          telegram_username: normalized.telegramUsername,
          source_channel: "telegram",
        })
        .select("id")
        .single();
      if (cErr || !created) {
        throw new Error("Failed to create Telegram contact");
      }
      contactId = created.id;
    }

    // 5. Find or create open/waiting conversation for this Telegram chat
    let conversationId: string;
    let humanHandoffActive = false;

    const { data: existingConv } = await admin
      .from("conversations")
      .select("id, human_handoff_active")
      .eq("organization_id", orgId)
      .eq("chatbot_id", conn.chatbot_id)
      .eq("channel", "telegram")
      .eq("external_chat_id", normalized.chatId)
      .neq("status", "resolved")
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingConv) {
      conversationId = existingConv.id;
      humanHandoffActive = existingConv.human_handoff_active;
    } else {
      const limitCheck = await enforceMonthlyConversationLimit(orgId);
      if (!limitCheck.allowed) {
        await sendTelegramMessage({
          botToken,
          chatId: normalized.chatId,
          text: "Thank you for reaching out. Our automated assistant is temporarily at capacity; a team member will follow up.",
        });
        return { ok: true, status: "plan_limit_reached", httpStatus: 200 };
      }

      const { data: createdConv, error: convErr } = await admin
        .from("conversations")
        .insert({
          organization_id: orgId,
          chatbot_id: conn.chatbot_id,
          contact_id: contactId,
          channel: "telegram",
          external_chat_id: normalized.chatId,
          status: "open",
          last_message_preview: normalized.text.slice(0, 140) || `[${normalized.unsupportedType}]`,
          last_message_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (convErr || !createdConv) {
        throw new Error("Failed to create Telegram conversation");
      }
      conversationId = createdConv.id;
    }

    // Log inbound message
    await admin.from("telegram_message_logs").insert({
      organization_id: orgId,
      connection_id: conn.id,
      conversation_id: conversationId,
      direction: "inbound",
      telegram_chat_id: normalized.chatId,
      telegram_message_id: String(normalized.messageId),
      status: "received",
    });

    const inboundContent =
      normalized.kind === "unsupported"
        ? `[Unsupported ${normalized.unsupportedType} message]${normalized.text ? ` ${normalized.text}` : ""}`
        : normalized.text;

    await admin.from("messages").insert({
      organization_id: orgId,
      conversation_id: conversationId,
      sender_type: "customer",
      content: inboundContent,
      channel: "telegram",
      external_message_id: String(normalized.messageId),
    });

    await admin
      .from("conversations")
      .update({
        last_message_at: new Date().toISOString(),
        last_message_preview: inboundContent.slice(0, 140),
      })
      .eq("id", conversationId)
      .eq("organization_id", orgId);

    // 6. If human handoff is active, DO NOT send automated AI response
    if (humanHandoffActive) {
      await admin
        .from("telegram_updates")
        .update({ status: "processed", processed_at: new Date().toISOString() })
        .eq("connection_id", conn.id)
        .eq("update_id", params.update.update_id);
      return { ok: true, status: "human_handoff_active", httpStatus: 200 };
    }

    await sendTelegramTypingAction(botToken, normalized.chatId);

    // 7. Determine reply text
    let replyText = "";
    let tokensUsed = 0;
    let responseTimeMs = 0;
    let ragChunksUsed = 0;
    let toolCalls: Array<{ name: string; arguments: string }> = [];

    if (normalized.kind === "start_command") {
      const { data: settings } = await admin
        .from("chatbot_settings")
        .select("welcome_message")
        .eq("chatbot_id", conn.chatbot_id)
        .eq("organization_id", orgId)
        .maybeSingle();
      replyText =
        settings?.welcome_message || "Hello! How can I assist you today?";
    } else if (normalized.kind === "unsupported") {
      replyText =
        "Thank you for your message! Right now I can best help with text messages. Please type your question and I will be happy to assist.";
    } else {
      const { data: recentMsgs } = await admin
        .from("messages")
        .select("sender_type, content")
        .eq("conversation_id", conversationId)
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(12);

      const history = (recentMsgs ?? [])
        .reverse()
        .slice(0, -1)
        .filter(
          (m) => m.sender_type === "customer" || m.sender_type === "assistant"
        )
        .map((m) => ({
          role: (m.sender_type === "customer" ? "user" : "assistant") as
            | "user"
            | "assistant",
          content: m.content,
        }));

      const aiRes = await generateAssistantReply({
        organizationId: orgId,
        chatbotId: conn.chatbot_id,
        conversationId,
        contactId,
        channel: "telegram",
        userMessage: normalized.text,
        history,
      });

      replyText = aiRes.reply;
      tokensUsed = aiRes.tokensUsed;
      responseTimeMs = aiRes.responseTimeMs;
      ragChunksUsed = aiRes.ragChunksUsed;
      toolCalls = aiRes.toolCalls;
    }

    // 8. Send reply via official Telegram Bot API
    const sent = await sendTelegramMessage({
      botToken,
      chatId: normalized.chatId,
      text: replyText,
    });

    await admin.from("messages").insert({
      organization_id: orgId,
      conversation_id: conversationId,
      sender_type: "assistant",
      content: replyText,
      channel: "telegram",
      external_message_id: String(sent.message_id),
      tokens_used: tokensUsed,
      response_time_ms: responseTimeMs,
      rag_chunks_used: ragChunksUsed,
      tool_calls: toolCalls.length > 0 ? toolCalls : null,
    });

    await admin.from("telegram_message_logs").insert({
      organization_id: orgId,
      connection_id: conn.id,
      conversation_id: conversationId,
      direction: "outbound",
      telegram_chat_id: normalized.chatId,
      telegram_message_id: String(sent.message_id),
      status: "sent",
    });

    await admin
      .from("conversations")
      .update({
        last_message_at: new Date().toISOString(),
        last_message_preview: replyText.slice(0, 140),
      })
      .eq("id", conversationId)
      .eq("organization_id", orgId);

    await admin
      .from("telegram_updates")
      .update({ status: "processed", processed_at: new Date().toISOString() })
      .eq("connection_id", conn.id)
      .eq("update_id", params.update.update_id);

    return { ok: true, status: "processed", httpStatus: 200 };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Processing failed";
    await admin
      .from("telegram_updates")
      .update({
        status: "failed",
        error_message: errMsg,
        processed_at: new Date().toISOString(),
      })
      .eq("connection_id", conn.id)
      .eq("update_id", params.update.update_id);

    await admin
      .from("telegram_connections")
      .update({ last_error: errMsg })
      .eq("id", conn.id);

    return { ok: false, status: "processing_failed", httpStatus: 200 };
  }
}

export async function sendHumanReplyToTelegram(params: {
  organizationId: string;
  chatbotId: string;
  telegramChatId: string;
  text: string;
  conversationId: string;
}): Promise<string | null> {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("telegram_connections")
    .select("id, encrypted_bot_token")
    .eq("organization_id", params.organizationId)
    .eq("chatbot_id", params.chatbotId)
    .eq("status", "connected")
    .maybeSingle();

  if (!conn) {
    return null;
  }

  const botToken = decryptSecret(conn.encrypted_bot_token);
  const sent = await sendTelegramMessage({
    botToken,
    chatId: params.telegramChatId,
    text: params.text,
  });

  await admin.from("telegram_message_logs").insert({
    organization_id: params.organizationId,
    connection_id: conn.id,
    conversation_id: params.conversationId,
    direction: "outbound",
    telegram_chat_id: params.telegramChatId,
    telegram_message_id: String(sent.message_id),
    status: "sent",
  });

  return String(sent.message_id);
}
