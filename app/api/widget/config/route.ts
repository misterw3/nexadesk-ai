import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { buildWidgetCorsHeaders, isOriginAllowed } from "@/lib/security/origin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function OPTIONS(request: Request) {
  const origin = request.headers.get("origin");
  return new NextResponse(null, {
    status: 204,
    headers: buildWidgetCorsHeaders(origin),
  });
}

export async function GET(request: Request) {
  const origin = request.headers.get("origin");
  const corsHeaders = buildWidgetCorsHeaders(origin);

  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(`widget-config:${ip}`, {
    windowMs: 60_000,
    maxRequests: 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: corsHeaders }
    );
  }

  const { searchParams } = new URL(request.url);
  const publicId = searchParams.get("chatbotId")?.trim();
  if (!publicId) {
    return NextResponse.json(
      { error: "chatbotId is required" },
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    const admin = createAdminClient();
    const { data: chatbot } = await admin
      .from("chatbots")
      .select("id, public_id, name, is_active, organization_id")
      .eq("public_id", publicId)
      .maybeSingle();

    if (!chatbot || !chatbot.is_active) {
      return NextResponse.json(
        { error: "Chatbot not found or inactive" },
        { status: 404, headers: corsHeaders }
      );
    }

    const { data: widget } = await admin
      .from("widget_configurations")
      .select(
        "enabled, title, subtitle, welcome_message, primary_color, position, logo_url, allowed_domains, placeholder_text"
      )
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
        { error: "Origin not permitted for this widget" },
        { status: 403, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      {
        chatbotId: chatbot.public_id,
        title: widget.title || chatbot.name,
        subtitle: widget.subtitle || "AI Business Assistant",
        welcomeMessage: widget.welcome_message,
        primaryColor: widget.primary_color || "#7c3aed",
        position: widget.position || "bottom-right",
        logoUrl: widget.logo_url || null,
        placeholderText: widget.placeholder_text || "Type your message...",
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load widget" },
      { status: 500, headers: corsHeaders }
    );
  }
}
