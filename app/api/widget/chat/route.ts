import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { widgetChatRequestSchema } from "@/lib/validation/schemas";
import { buildWidgetCorsHeaders, isOriginAllowed } from "@/lib/security/origin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { generateAssistantReply } from "@/services/chatbot.service";
import { enforceMonthlyConversationLimit } from "@/services/subscription.service";

export async function OPTIONS(request: Request) {
  const origin = request.headers.get("origin");
  return new NextResponse(null, {
    status: 204,
    headers: buildWidgetCorsHeaders(origin),
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const corsHeaders = buildWidgetCorsHeaders(origin);

  try {
    const body = await request.json();
    const parsed = widgetChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400, headers: corsHeaders }
      );
    }

    const { chatbotId: publicId, visitorId, message, visitorName, visitorEmail } =
      parsed.data;

    // Rate limit per IP + chatbot public ID (30 msgs/min)
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`widget-chat:${publicId}:${ip}`, {
      windowMs: 60_000,
      maxRequests: 30,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait a moment." },
        { status: 429, headers: corsHeaders }
      );
    }

    const admin = createAdminClient();
    const { data: chatbot } = await admin
      .from("chatbots")
      .select("id, organization_id, is_active, name")
      .eq("public_id", publicId)
      .maybeSingle();

    if (!chatbot || !chatbot.is_active) {
      return NextResponse.json(
        { error: "Chatbot unavailable" },
        { status: 404, headers: corsHeaders }
      );
    }

    const { data: widget } = await admin
      .from("widget_configurations")
      .select("enabled, allowed_domains")
      .eq("chatbot_id", chatbot.id)
      .eq("organization_id", chatbot.organization_id)
      .maybeSingle();

    if (!widget || !widget.enabled) {
      return NextResponse.json(
        { error: "Widget is disabled" },
        { status: 403, headers: corsHeaders }
      );
    }

    if (!isOriginAllowed(origin, widget.allowed_domains)) {
      return NextResponse.json(
        { error: "Origin not allowed" },
        { status: 403, headers: corsHeaders }
      );
    }

    const orgId = chatbot.organization_id;

    // 1. Upsert Contact by visitor_id scoped to organization_id
    let contactId: string;
    const { data: existingContact } = await admin
      .from("contacts")
      .select("id")
      .eq("organization_id", orgId)
      .eq("visitor_id", visitorId)
      .maybeSingle();

    if (existingContact) {
      contactId = existingContact.id;
    } else {
      const { data: createdContact, error: contactErr } = await admin
        .from("contacts")
        .insert({
          organization_id: orgId,
          visitor_id: visitorId,
          full_name: visitorName || null,
          email: visitorEmail || null,
          source_channel: "website",
        })
        .select("id")
        .single();
      if (contactErr || !createdContact) {
        return NextResponse.json(
          { error: "Failed to initialize visitor contact" },
          { status: 500, headers: corsHeaders }
        );
      }
      contactId = createdContact.id;
    }

    // 2. Resolve or create Conversation strictly scoped to orgId
    let conversationId = parsed.data.conversationId || null;
    let humanHandoffActive = false;

    if (conversationId) {
      const { data: existingConv } = await admin
        .from("conversations")
        .select("id, human_handoff_active")
        .eq("id", conversationId)
        .eq("organization_id", orgId)
        .eq("chatbot_id", chatbot.id)
        .maybeSingle();

      if (existingConv) {
        humanHandoffActive = existingConv.human_handoff_active;
      } else {
        conversationId = null;
      }
    }

    if (!conversationId) {
      const convLimit = await enforceMonthlyConversationLimit(orgId);
      if (!convLimit.allowed) {
        return NextResponse.json(
          {
            error:
              "This business has reached its monthly conversation capacity. Please try again later.",
          },
          { status: 429, headers: corsHeaders }
        );
      }

      const { data: newConv, error: convErr } = await admin
        .from("conversations")
        .insert({
          organization_id: orgId,
          chatbot_id: chatbot.id,
          contact_id: contactId,
          channel: "website",
          external_chat_id: visitorId,
          status: "open",
          last_message_preview: message.slice(0, 140),
          last_message_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (convErr || !newConv) {
        return NextResponse.json(
          { error: "Failed to create conversation" },
          { status: 500, headers: corsHeaders }
        );
      }
      conversationId = newConv.id;
    }

    // 3. Save inbound customer message
    await admin.from("messages").insert({
      organization_id: orgId,
      conversation_id: conversationId,
      sender_type: "customer",
      content: message,
      channel: "website",
    });

    await admin
      .from("conversations")
      .update({
        last_message_at: new Date().toISOString(),
        last_message_preview: message.slice(0, 140),
      })
      .eq("id", conversationId)
      .eq("organization_id", orgId);

    // 4. Respect Human Handoff — do not auto-reply with AI while human takeover is active
    if (humanHandoffActive) {
      return NextResponse.json(
        {
          conversationId,
          reply: null,
          humanHandoffActive: true,
          notice: "A human team member is handling this conversation.",
        },
        { headers: corsHeaders }
      );
    }

    // 5. Load recent message history
    const { data: recentMsgs } = await admin
      .from("messages")
      .select("sender_type, content")
      .eq("conversation_id", conversationId)
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(12);

    const history = (recentMsgs ?? [])
      .reverse()
      .slice(0, -1) // exclude the message we just inserted
      .filter(
        (m) => m.sender_type === "customer" || m.sender_type === "assistant"
      )
      .map((m) => ({
        role: (m.sender_type === "customer" ? "user" : "assistant") as
          | "user"
          | "assistant",
        content: m.content,
      }));

    // 6. Generate AI response
    const aiResult = await generateAssistantReply({
      organizationId: orgId,
      chatbotId: chatbot.id,
      conversationId,
      contactId,
      channel: "website",
      userMessage: message,
      history,
    });

    // 7. Save assistant message
    await admin.from("messages").insert({
      organization_id: orgId,
      conversation_id: conversationId,
      sender_type: "assistant",
      content: aiResult.reply,
      channel: "website",
      tokens_used: aiResult.tokensUsed,
      response_time_ms: aiResult.responseTimeMs,
      rag_chunks_used: aiResult.ragChunksUsed,
      tool_calls: aiResult.toolCalls.length > 0 ? aiResult.toolCalls : null,
    });

    await admin
      .from("conversations")
      .update({
        last_message_at: new Date().toISOString(),
        last_message_preview: aiResult.reply.slice(0, 140),
      })
      .eq("id", conversationId)
      .eq("organization_id", orgId);

    return NextResponse.json(
      {
        conversationId,
        reply: aiResult.reply,
        humanHandoffActive: aiResult.handoffTriggered,
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Chat request failed" },
      { status: 500, headers: corsHeaders }
    );
  }
}
