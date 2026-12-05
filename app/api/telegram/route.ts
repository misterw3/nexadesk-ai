import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { telegramConnectSchema } from "@/lib/validation/schemas";
import {
  connectTelegramBot,
  disconnectTelegramBot,
} from "@/services/telegram.service";
import { getIntegrationStatus } from "@/lib/env";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const supabase = await createClient();

    // Explicitly select safe columns ONLY — NEVER return encrypted_bot_token or webhook_secret_hash
    const [{ data: connections }, { data: chatbots }, { data: lastLog }, { count: indexedDocsCount }] =
      await Promise.all([
        supabase
          .from("telegram_connections")
          .select(
            "id, organization_id, chatbot_id, bot_id, bot_username, bot_display_name, webhook_url, status, last_error, connected_at, created_at, updated_at"
          )
          .eq("organization_id", ctx.activeOrganization.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("chatbots")
          .select("id, name, is_active")
          .eq("organization_id", ctx.activeOrganization.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("telegram_message_logs")
          .select("created_at, direction, status")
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
      ]);

    const envStatus = getIntegrationStatus();

    return NextResponse.json({
      connections: connections ?? [],
      chatbots: chatbots ?? [],
      role: ctx.activeRole,
      aiEngineConfigured: envStatus.openai,
      indexedDocumentsCount: indexedDocsCount ?? 0,
      lastSuccessfulMessageAt: lastLog?.created_at ?? null,
      serverReady: envStatus.encryption && envStatus.telegramWebhookBase,
      missingRequirements: [
        ...(!envStatus.encryption ? ["ENCRYPTION_KEY (32+ chars)"] : []),
        ...(!envStatus.telegramWebhookBase
          ? ["TELEGRAM_WEBHOOK_BASE_URL (HTTPS)"]
          : []),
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
    const parsed = telegramConnectSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid bot token or chatbot selection", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const connection = await connectTelegramBot({
      organizationId: ctx.activeOrganization.id,
      chatbotId: parsed.data.chatbotId,
      botToken: parsed.data.botToken,
    });

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "telegram.connected",
      resourceType: "telegram_connection",
      resourceId: connection.id,
      details: { botUsername: connection.bot_username },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ connection }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to connect Telegram bot",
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
        { error: "connectionId is required" },
        { status: 400 }
      );
    }

    await disconnectTelegramBot({
      organizationId: ctx.activeOrganization.id,
      connectionId,
    });

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "telegram.disconnected",
      resourceType: "telegram_connection",
      resourceId: connectionId,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ disconnected: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to disconnect" },
      { status: 400 }
    );
  }
}
