import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import {
  sendHumanReplySchema,
  updateConversationSchema,
} from "@/lib/validation/schemas";
import { sendHumanReplyToTelegram } from "@/services/telegram.service";
import { sendHumanReplyToWhatsApp } from "@/services/whatsapp.service";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const ctx = await requireOrgAccess();
    const { conversationId } = await context.params;
    const supabase = await createClient();

    const [{ data: conversation }, { data: messages }] = await Promise.all([
      supabase
        .from("conversations")
        .select("*, contacts(*), chatbots(id, name, public_id)")
        .eq("id", conversationId)
        .eq("organization_id", ctx.activeOrganization.id)
        .single(),
      supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .eq("organization_id", ctx.activeOrganization.id)
        .order("created_at", { ascending: true }),
    ]);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      conversation,
      messages: messages ?? [],
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const ctx = await requireOrgAccess();
    const { conversationId } = await context.params;
    const body = await request.json();
    const parsed = updateConversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const patch: Record<string, unknown> = {};
    if (parsed.data.status !== undefined) patch.status = parsed.data.status;
    if (parsed.data.human_handoff_active !== undefined) {
      patch.human_handoff_active = parsed.data.human_handoff_active;
    }
    if (parsed.data.assigned_to !== undefined) {
      patch.assigned_to = parsed.data.assigned_to;
    }

    const { data, error } = await supabase
      .from("conversations")
      .update(patch)
      .eq("id", conversationId)
      .eq("organization_id", ctx.activeOrganization.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Conversation not found" },
        { status: 404 }
      );
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "conversation.updated",
      resourceType: "conversation",
      resourceId: conversationId,
      details: patch,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ conversation: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Allows a human team member to reply inside a conversation.
 * Automatically activates human handoff so AI does not interrupt,
 * and delivers the message to Telegram if the conversation channel is Telegram.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const ctx = await requireOrgAccess();
    const { conversationId } = await context.params;
    const body = await request.json();
    const parsed = sendHumanReplySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Message content is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: conv } = await supabase
      .from("conversations")
      .select("id, chatbot_id, channel, external_chat_id")
      .eq("id", conversationId)
      .eq("organization_id", ctx.activeOrganization.id)
      .single();

    if (!conv) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    let externalMessageId: string | null = null;
    if (conv.channel === "telegram" && conv.external_chat_id) {
      externalMessageId = await sendHumanReplyToTelegram({
        organizationId: ctx.activeOrganization.id,
        chatbotId: conv.chatbot_id,
        telegramChatId: conv.external_chat_id,
        text: parsed.data.content,
        conversationId: conv.id,
      });
    } else if (conv.channel === "whatsapp" && conv.external_chat_id) {
      externalMessageId = await sendHumanReplyToWhatsApp({
        organizationId: ctx.activeOrganization.id,
        chatbotId: conv.chatbot_id,
        waId: conv.external_chat_id,
        text: parsed.data.content,
        conversationId: conv.id,
      });
    }

    const { data: msg, error: msgErr } = await supabase
      .from("messages")
      .insert({
        organization_id: ctx.activeOrganization.id,
        conversation_id: conv.id,
        sender_type: "human_agent",
        sender_id: ctx.user.id,
        content: parsed.data.content,
        channel: conv.channel,
        external_message_id: externalMessageId,
      })
      .select("*")
      .single();

    if (msgErr) {
      return NextResponse.json({ error: msgErr.message }, { status: 500 });
    }

    await supabase
      .from("conversations")
      .update({
        human_handoff_active: true,
        assigned_to: ctx.user.id,
        last_message_at: new Date().toISOString(),
        last_message_preview: parsed.data.content.slice(0, 140),
      })
      .eq("id", conv.id)
      .eq("organization_id", ctx.activeOrganization.id);

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send reply" },
      { status: 500 }
    );
  }
}
