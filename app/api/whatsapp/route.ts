import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { whatsappConnectSchema } from "@/lib/validation/schemas";
import {
  connectWhatsAppCloud,
  disconnectWhatsAppCloud,
} from "@/services/whatsapp.service";
import {
  enforceWhatsAppConnectionLimit,
  getOrganizationPlan,
  getPlanEntitlements,
} from "@/services/subscription.service";
import { getIntegrationStatus } from "@/lib/env";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const supabase = await createClient();
    const admin = createAdminClient();

    const [connRes, chatbotsRes, lastLogRes, docsRes, planInfo, waLimit] =
      await Promise.all([
        supabase
          .from("whatsapp_connections")
          .select(
            "id, organization_id, chatbot_id, phone_number_id, waba_id, display_phone_number, verified_name, webhook_url, status, last_error, connected_at, created_at, updated_at"
          )
          .eq("organization_id", ctx.activeOrganization.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("chatbots")
          .select("id, name, is_active")
          .eq("organization_id", ctx.activeOrganization.id)
          .order("created_at", { ascending: true }),
        admin
          .from("whatsapp_message_logs")
          .select("created_at")
          .eq("organization_id", ctx.activeOrganization.id)
          .in("status", ["sent", "received"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("knowledge_documents")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", ctx.activeOrganization.id)
          .eq("status", "indexed"),
        getOrganizationPlan(ctx.activeOrganization.id),
        enforceWhatsAppConnectionLimit(ctx.activeOrganization.id),
      ]);

    const entitlements = getPlanEntitlements(planInfo.plan);
    const envStatus = getIntegrationStatus();
    const webhookBase =
      process.env.TELEGRAM_WEBHOOK_BASE_URL || process.env.APP_URL || "";
    const httpsReady = webhookBase.startsWith("https://");

    return NextResponse.json({
      connections: connRes.error ? [] : (connRes.data ?? []),
      migrationRequired: Boolean(connRes.error),
      chatbots: chatbotsRes.data ?? [],
      role: ctx.activeRole,
      aiEngineConfigured: envStatus.openai,
      indexedDocumentsCount: docsRes.count ?? 0,
      lastSuccessfulMessageAt: lastLogRes.error
        ? null
        : (lastLogRes.data?.created_at ?? null),
      serverReady: envStatus.encryption && httpsReady,
      planEntitlement: {
        planName: entitlements.planName,
        planCode: entitlements.planCode,
        allowWhatsAppCloud: entitlements.allowWhatsAppCloud,
        limit: waLimit,
      },
      missingRequirements: [
        ...(!envStatus.encryption ? ["ENCRYPTION_KEY (32+ chars)"] : []),
        ...(!httpsReady ? ["HTTPS Public URL (ngrok / domain)"] : []),
      ],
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
    const parsed = whatsappConnectSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data WhatsApp Cloud API tidak valid",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const waLimit = await enforceWhatsAppConnectionLimit(ctx.activeOrganization.id);
    if (!waLimit.allowed) {
      return NextResponse.json(
        { error: waLimit.reason, code: "PLAN_LOCKED" },
        { status: 403 }
      );
    }

    const { connection, verifyToken } = await connectWhatsAppCloud({
      organizationId: ctx.activeOrganization.id,
      chatbotId: parsed.data.chatbotId,
      phoneNumberId: parsed.data.phoneNumberId,
      wabaId: parsed.data.wabaId,
      accessToken: parsed.data.accessToken,
      appSecret: parsed.data.appSecret,
    });

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "whatsapp.connected",
      resourceType: "whatsapp_connection",
      resourceId: connection.id,
      details: {
        phoneNumberId: connection.phone_number_id,
        displayPhone: connection.display_phone_number,
      },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ connection, verifyToken }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menghubungkan WhatsApp Cloud API",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { searchParams } = new URL(request.url);
    const connectionId = searchParams.get("connectionId");
    if (!connectionId) {
      return NextResponse.json(
        { error: "connectionId wajib diisi" },
        { status: 400 }
      );
    }

    await disconnectWhatsAppCloud({
      organizationId: ctx.activeOrganization.id,
      connectionId,
    });

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "whatsapp.disconnected",
      resourceType: "whatsapp_connection",
      resourceId: connectionId,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ disconnected: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memutus koneksi" },
      { status: 400 }
    );
  }
}
