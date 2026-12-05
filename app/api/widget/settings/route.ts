import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { widgetConfigSchema } from "@/lib/validation/schemas";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  enforceWidgetCustomizationAllowed,
  getOrganizationPlan,
  getPlanEntitlements,
} from "@/services/subscription.service";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const supabase = await createClient();

    const [{ data: chatbots }, { data: configs }, planInfo] = await Promise.all([
      supabase
        .from("chatbots")
        .select("id, name, public_id, is_active")
        .eq("organization_id", ctx.activeOrganization.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("widget_configurations")
        .select("*")
        .eq("organization_id", ctx.activeOrganization.id),
      getOrganizationPlan(ctx.activeOrganization.id),
    ]);

    const entitlements = getPlanEntitlements(planInfo.plan);

    return NextResponse.json({
      chatbots: chatbots ?? [],
      configurations: configs ?? [],
      role: ctx.activeRole,
      allowWidgetCustomization: entitlements.allowWidgetCustomization,
      planName: entitlements.planName,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const body = await request.json();
    const parsed = widgetConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const d = parsed.data;

    // Verify chatbot belongs to this organization
    const { data: bot } = await supabase
      .from("chatbots")
      .select("id")
      .eq("id", d.chatbot_id)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!bot) {
      return NextResponse.json({ error: "Chatbot not found" }, { status: 404 });
    }

    const customizationCheck = await enforceWidgetCustomizationAllowed(
      ctx.activeOrganization.id
    );

    // Load existing config so Starter plans cannot bypass branding locks via API
    const { data: existingConfig } = await supabase
      .from("widget_configurations")
      .select("primary_color, position, logo_url, allowed_domains")
      .eq("chatbot_id", d.chatbot_id)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!customizationCheck.allowed) {
      const currentColor = (existingConfig?.primary_color || "#7c3aed").toLowerCase();
      const currentPosition = existingConfig?.position || "bottom-right";
      const currentLogo = existingConfig?.logo_url || "";
      const currentDomains = existingConfig?.allowed_domains || [];

      const attemptedBrandingChange =
        d.primary_color.toLowerCase() !== currentColor ||
        d.position !== currentPosition ||
        (d.logo_url || "") !== currentLogo ||
        JSON.stringify(d.allowed_domains) !== JSON.stringify(currentDomains);

      if (attemptedBrandingChange) {
        return NextResponse.json(
          { error: customizationCheck.reason, code: "PLAN_LOCKED" },
          { status: 403 }
        );
      }
    }

    const { data, error } = await supabase
      .from("widget_configurations")
      .upsert(
        {
          organization_id: ctx.activeOrganization.id,
          chatbot_id: d.chatbot_id,
          enabled: d.enabled,
          title: d.title,
          subtitle: d.subtitle || null,
          welcome_message: d.welcome_message,
          primary_color: customizationCheck.allowed
            ? d.primary_color
            : existingConfig?.primary_color || "#7c3aed",
          position: customizationCheck.allowed
            ? d.position
            : existingConfig?.position || "bottom-right",
          logo_url: customizationCheck.allowed
            ? d.logo_url || null
            : existingConfig?.logo_url || null,
          allowed_domains: customizationCheck.allowed
            ? d.allowed_domains
            : existingConfig?.allowed_domains || [],
          placeholder_text: d.placeholder_text,
        },
        { onConflict: "chatbot_id" }
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "widget.updated",
      resourceType: "widget_configuration",
      resourceId: data.id,
      details: { enabled: d.enabled, allowedDomains: d.allowed_domains.length },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ configuration: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
