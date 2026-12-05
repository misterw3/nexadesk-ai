import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { createChatbotSchema } from "@/lib/validation/schemas";
import { enforceChatbotLimit } from "@/services/subscription.service";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("chatbots")
      .select("*, chatbot_settings(*)")
      .eq("organization_id", ctx.activeOrganization.id)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({
      chatbots: data ?? [],
      role: ctx.activeRole,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const body = await request.json();
    const parsed = createChatbotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const limitCheck = await enforceChatbotLimit(ctx.activeOrganization.id);
    if (!limitCheck.allowed) {
      return NextResponse.json({ error: limitCheck.reason }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: chatbot, error } = await admin
      .from("chatbots")
      .insert({
        organization_id: ctx.activeOrganization.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
        primary_channel: parsed.data.primary_channel,
        is_active: true,
      })
      .select("*")
      .single();

    if (error || !chatbot) {
      return NextResponse.json(
        { error: error?.message || "Failed to create chatbot" },
        { status: 500 }
      );
    }

    await admin.from("chatbot_settings").insert({
      organization_id: ctx.activeOrganization.id,
      chatbot_id: chatbot.id,
      system_prompt: `You are ${chatbot.name}, an AI assistant for ${ctx.activeOrganization.name}. Answer customer questions accurately using verified knowledge.`,
      welcome_message: `Hello! I'm ${chatbot.name}. How can I assist you today?`,
    });

    await admin.from("widget_configurations").insert({
      organization_id: ctx.activeOrganization.id,
      chatbot_id: chatbot.id,
      enabled: true,
      title: chatbot.name,
      subtitle: `${ctx.activeOrganization.name} AI Support`,
      welcome_message: `Hi! Ask ${chatbot.name} anything.`,
    });

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "chatbot.created",
      resourceType: "chatbot",
      resourceId: chatbot.id,
      details: { name: chatbot.name },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ chatbot }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
