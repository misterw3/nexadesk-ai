import { createAdminClient } from "@/lib/supabase/server";
import {
  decryptSecret,
  encryptSecret,
  generateWebhookSecret,
  sha256Hex,
} from "@/lib/security/encryption";
import {
  getWhatsAppPhoneNumberInfo,
  markWhatsAppMessageRead,
  sendWhatsAppTextMessage,
} from "@/lib/whatsapp/client";
import {
  buildWhatsAppWebhookUrl,
  verifyWhatsAppSignature,
} from "@/lib/whatsapp/security";
import type { WhatsAppWebhookPayload } from "@/lib/whatsapp/types";
import { generateAssistantReply } from "@/services/chatbot.service";
import { enforceMonthlyConversationLimit } from "@/services/subscription.service";
import { getServerEnv } from "@/lib/env";

export async function connectWhatsAppCloud(params: {
  organizationId: string;
  chatbotId: string;
  phoneNumberId: string;
  wabaId?: string;
  accessToken: string;
  appSecret?: string;
}) {
  const env = getServerEnv();
  if (!env.ENCRYPTION_KEY) {
    throw new Error("ENCRYPTION_KEY belum diatur di server.");
  }

  const webhookBase = env.TELEGRAM_WEBHOOK_BASE_URL || env.APP_URL;
  if (!webhookBase || !webhookBase.startsWith("https://")) {
    throw new Error(
      "URL publik HTTPS (TELEGRAM_WEBHOOK_BASE_URL atau APP_URL) wajib diatur karena Meta WhatsApp Cloud API memerlukan webhook HTTPS."
    );
  }

  const admin = createAdminClient();
  const { data: chatbot } = await admin
    .from("chatbots")
    .select("id")
    .eq("id", params.chatbotId)
    .eq("organization_id", params.organizationId)
    .maybeSingle();

  if (!chatbot) {
    throw new Error("Chatbot tidak ditemukan di organisasi ini.");
  }

  // 1. Validate Phone Number ID & Access Token directly against Meta Graph API
  const info = await getWhatsAppPhoneNumberInfo(
    params.phoneNumberId,
    params.accessToken
  );

  // 2. Encrypt credentials & generate one-time Meta Webhook Verify Token
  const encryptedAccessToken = encryptSecret(params.accessToken);
  const encryptedAppSecret = params.appSecret?.trim()
    ? encryptSecret(params.appSecret.trim())
    : null;
  const rawVerifyToken = `nxd_wa_${generateWebhookSecret(16)}`;
  const verifyTokenHash = sha256Hex(rawVerifyToken);

  const connectionId = crypto.randomUUID();
  const webhookUrl = buildWhatsAppWebhookUrl(webhookBase, connectionId);

  const { data: connection, error } = await admin
    .from("whatsapp_connections")
    .upsert(
      {
        id: connectionId,
        organization_id: params.organizationId,
        chatbot_id: params.chatbotId,
        phone_number_id: params.phoneNumberId,
        waba_id: params.wabaId?.trim() || null,
        display_phone_number: info.display_phone_number || null,
        verified_name: info.verified_name || "WhatsApp Business",
        encrypted_access_token: encryptedAccessToken,
        encrypted_app_secret: encryptedAppSecret,
        verify_token_hash: verifyTokenHash,
        webhook_url: webhookUrl,
        status: "connected",
        last_error: null,
        connected_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,phone_number_id" }
    )
    .select(
      "id, organization_id, chatbot_id, phone_number_id, waba_id, display_phone_number, verified_name, webhook_url, status, last_error, connected_at, created_at, updated_at"
    )
    .single();

  if (error || !connection) {
    throw new Error(
      error?.message?.includes("whatsapp_connections")
        ? "Tabel whatsapp_connections belum ada. Jalankan migrasi supabase/migrations/20261205000002_whatsapp_cloud_api.sql di Supabase SQL Editor."
        : error?.message || "Gagal menyimpan koneksi WhatsApp."
    );
  }

  return {
    connection,
    // Returned once so admin can paste into Meta Developer Dashboard -> Webhook Verify Token
    verifyToken: rawVerifyToken,
  };
}

export async function disconnectWhatsAppCloud(params: {
  organizationId: string;
  connectionId: string;
}): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("whatsapp_connections")
    .delete()
    .eq("id", params.connectionId)
    .eq("organization_id", params.organizationId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function processWhatsAppWebhook(params: {
  connectionId: string;
  rawBody: string;
  signatureHeader: string | null;
  payload: WhatsAppWebhookPayload;
}): Promise<{ ok: boolean; status: string; httpStatus: number }> {
  const admin = createAdminClient();

  const { data: conn } = await admin
    .from("whatsapp_connections")
    .select(
      "id, organization_id, chatbot_id, phone_number_id, encrypted_access_token, encrypted_app_secret, status"
    )
    .eq("id", params.connectionId)
    .maybeSingle();

  if (!conn || conn.status !== "connected") {
    return { ok: false, status: "connection_not_found", httpStatus: 404 };
  }

  // Verify X-Hub-Signature-256 if App Secret is configured
  if (conn.encrypted_app_secret) {
    const appSecret = decryptSecret(conn.encrypted_app_secret);
    if (
      !verifyWhatsAppSignature(params.rawBody, params.signatureHeader, appSecret)
    ) {
      return { ok: false, status: "invalid_signature", httpStatus: 401 };
    }
  }

  const orgId = conn.organization_id;
  const accessToken = decryptSecret(conn.encrypted_access_token);

  const entries = params.payload.entry ?? [];
  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value || value.messaging_product !== "whatsapp") continue;

      const messages = value.messages ?? [];
      if (messages.length === 0) continue;

      const profileMap = new Map<string, string>();
      for (const c of value.contacts ?? []) {
        if (c.wa_id && c.profile?.name) {
          profileMap.set(c.wa_id, c.profile.name);
        }
      }

      for (const msg of messages) {
        const waId = msg.from;
        const waMessageId = msg.id;
        if (!waId || !waMessageId) continue;

        // 1. Idempotency check via unique (connection_id, wa_message_id)
        const { error: dedupErr } = await admin
          .from("whatsapp_message_logs")
          .insert({
            organization_id: orgId,
            connection_id: conn.id,
            direction: "inbound",
            wa_id: waId,
            wa_message_id: waMessageId,
            status: "received",
          });

        if (dedupErr?.code === "23505") {
          continue; // duplicate delivery from Meta
        }

        const displayName = profileMap.get(waId) || `WhatsApp +${waId}`;

        let inboundText = "";
        let isUnsupported = false;
        if (msg.type === "text" && msg.text?.body) {
          inboundText = msg.text.body.trim();
        } else if (msg.type === "button" && msg.button?.text) {
          inboundText = msg.button.text.trim();
        } else if (
          msg.type === "interactive" &&
          (msg.interactive?.button_reply?.title ||
            msg.interactive?.list_reply?.title)
        ) {
          inboundText = (
            msg.interactive.button_reply?.title ||
            msg.interactive.list_reply?.title ||
            ""
          ).trim();
        } else {
          isUnsupported = true;
          inboundText = `[Pesan ${msg.type} tidak didukung]`;
        }

        // 2. Upsert Contact scoped to orgId
        let contactId: string;
        const { data: existingContact } = await admin
          .from("contacts")
          .select("id")
          .eq("organization_id", orgId)
          .eq("whatsapp_wa_id", waId)
          .maybeSingle();

        if (existingContact) {
          contactId = existingContact.id;
        } else {
          const { data: createdContact, error: cErr } = await admin
            .from("contacts")
            .insert({
              organization_id: orgId,
              full_name: displayName,
              phone: `+${waId}`,
              whatsapp_wa_id: waId,
              source_channel: "whatsapp",
            })
            .select("id")
            .single();
          if (cErr || !createdContact) continue;
          contactId = createdContact.id;
        }

        // 3. Find or create open conversation
        let conversationId: string;
        let humanHandoffActive = false;

        const { data: existingConv } = await admin
          .from("conversations")
          .select("id, human_handoff_active")
          .eq("organization_id", orgId)
          .eq("chatbot_id", conn.chatbot_id)
          .eq("channel", "whatsapp")
          .eq("external_chat_id", waId)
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
            await sendWhatsAppTextMessage({
              phoneNumberId: conn.phone_number_id,
              accessToken,
              to: waId,
              text: "Terima kasih telah menghubungi kami. Asisten otomatis sedang mencapai kapasitas bulanan; tim kami akan segera membantu Anda.",
            });
            continue;
          }

          const { data: createdConv, error: convErr } = await admin
            .from("conversations")
            .insert({
              organization_id: orgId,
              chatbot_id: conn.chatbot_id,
              contact_id: contactId,
              channel: "whatsapp",
              external_chat_id: waId,
              status: "open",
              last_message_preview: inboundText.slice(0, 140),
              last_message_at: new Date().toISOString(),
            })
            .select("id")
            .single();
          if (convErr || !createdConv) continue;
          conversationId = createdConv.id;
        }

        // Save inbound message
        await admin.from("messages").insert({
          organization_id: orgId,
          conversation_id: conversationId,
          sender_type: "customer",
          content: inboundText,
          channel: "whatsapp",
          external_message_id: waMessageId,
        });

        await admin
          .from("conversations")
          .update({
            last_message_at: new Date().toISOString(),
            last_message_preview: inboundText.slice(0, 140),
          })
          .eq("id", conversationId)
          .eq("organization_id", orgId);

        await markWhatsAppMessageRead({
          phoneNumberId: conn.phone_number_id,
          accessToken,
          messageId: waMessageId,
        });

        // 4. Respect Human Handoff
        if (humanHandoffActive) {
          continue;
        }

        try {
          let replyText = "";
          let tokensUsed = 0;
          let responseTimeMs = 0;
          let ragChunksUsed = 0;
          let toolCalls: Array<{ name: string; arguments: string }> = [];

          if (isUnsupported) {
            replyText =
              "Terima kasih atas pesan Anda! Saat ini saya paling optimal membantu pesan teks. Silakan ketik pertanyaan Anda agar saya dapat membantu.";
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
                (m) =>
                  m.sender_type === "customer" || m.sender_type === "assistant"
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
              channel: "whatsapp",
              userMessage: inboundText,
              history,
            });

            replyText = aiRes.reply;
            tokensUsed = aiRes.tokensUsed;
            responseTimeMs = aiRes.responseTimeMs;
            ragChunksUsed = aiRes.ragChunksUsed;
            toolCalls = aiRes.toolCalls;
          }

          const sent = await sendWhatsAppTextMessage({
            phoneNumberId: conn.phone_number_id,
            accessToken,
            to: waId,
            text: replyText,
          });

          await admin.from("messages").insert({
            organization_id: orgId,
            conversation_id: conversationId,
            sender_type: "assistant",
            content: replyText,
            channel: "whatsapp",
            external_message_id: sent.messageId,
            tokens_used: tokensUsed,
            response_time_ms: responseTimeMs,
            rag_chunks_used: ragChunksUsed,
            tool_calls: toolCalls.length > 0 ? toolCalls : null,
          });

          if (sent.messageId) {
            await admin.from("whatsapp_message_logs").insert({
              organization_id: orgId,
              connection_id: conn.id,
              conversation_id: conversationId,
              direction: "outbound",
              wa_id: waId,
              wa_message_id: sent.messageId,
              status: "sent",
            });
          }

          await admin
            .from("conversations")
            .update({
              last_message_at: new Date().toISOString(),
              last_message_preview: replyText.slice(0, 140),
            })
            .eq("id", conversationId)
            .eq("organization_id", orgId);
        } catch (err) {
          const errMsg =
            err instanceof Error ? err.message : "WhatsApp reply failed";
          await admin
            .from("whatsapp_connections")
            .update({ last_error: errMsg })
            .eq("id", conn.id);
        }
      }
    }
  }

  return { ok: true, status: "processed", httpStatus: 200 };
}

export async function sendHumanReplyToWhatsApp(params: {
  organizationId: string;
  chatbotId: string;
  waId: string;
  text: string;
  conversationId: string;
}): Promise<string | null> {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("whatsapp_connections")
    .select("id, phone_number_id, encrypted_access_token")
    .eq("organization_id", params.organizationId)
    .eq("chatbot_id", params.chatbotId)
    .eq("status", "connected")
    .maybeSingle();

  if (!conn) return null;

  const accessToken = decryptSecret(conn.encrypted_access_token);
  const sent = await sendWhatsAppTextMessage({
    phoneNumberId: conn.phone_number_id,
    accessToken,
    to: params.waId,
    text: params.text,
  });

  if (sent.messageId) {
    await admin.from("whatsapp_message_logs").insert({
      organization_id: params.organizationId,
      connection_id: conn.id,
      conversation_id: params.conversationId,
      direction: "outbound",
      wa_id: params.waId,
      wa_message_id: sent.messageId,
      status: "sent",
    });
  }

  return sent.messageId;
}
