import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { updateChatbotSettingsSchema } from "@/lib/validation/schemas";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ chatbotId: string }> }
) {
  try {
    const ctx = await requireOrgAccess();
    const { chatbotId } = await context.params;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("chatbots")
      .select("*, chatbot_settings(*)")
      .eq("id", chatbotId)
      .eq("organization_id", ctx.activeOrganization.id)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Chatbot not found" }, { status: 404 });
    }

    return NextResponse.json({ chatbot: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ chatbotId: string }> }
) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { chatbotId } = await context.params;
    const body = await request.json();
    const parsed = updateChatbotSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const d = parsed.data;

    if (
      d.name !== undefined ||
      d.description !== undefined ||
      d.is_active !== undefined ||
      d.primary_channel !== undefined
    ) {
      const botPatch: Record<string, unknown> = {};
      if (d.name !== undefined) botPatch.name = d.name;
      if (d.description !== undefined) botPatch.description = d.description;
      if (d.is_active !== undefined) botPatch.is_active = d.is_active;
      if (d.primary_channel !== undefined)
        botPatch.primary_channel = d.primary_channel;

      const { error: botErr } = await supabase
        .from("chatbots")
        .update(botPatch)
        .eq("id", chatbotId)
        .eq("organization_id", ctx.activeOrganization.id);

      if (botErr) {
        return NextResponse.json({ error: botErr.message }, { status: 500 });
      }
    }

    const { data: settings, error: setErr } = await supabase
      .from("chatbot_settings")
      .update({
        system_prompt: d.system_prompt,
        tone: d.tone,
        welcome_message: d.welcome_message,
        fallback_message: d.fallback_message,
        supported_languages: d.supported_languages,
        model: d.model,
        temperature: d.temperature,
        max_tokens: d.max_tokens,
        enable_lead_capture: d.enable_lead_capture,
        enable_human_handoff: d.enable_human_handoff,
        enable_rag: d.enable_rag,
      })
      .eq("chatbot_id", chatbotId)
      .eq("organization_id", ctx.activeOrganization.id)
      .select("*")
      .single();

    if (setErr) {
      return NextResponse.json({ error: setErr.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "chatbot.updated",
      resourceType: "chatbot",
      resourceId: chatbotId,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ settings });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ chatbotId: string }> }
) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { chatbotId } = await context.params;
    const supabase = await createClient();

    const { error } = await supabase
      .from("chatbots")
      .delete()
      .eq("id", chatbotId)
      .eq("organization_id", ctx.activeOrganization.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "chatbot.deleted",
      resourceType: "chatbot",
      resourceId: chatbotId,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
