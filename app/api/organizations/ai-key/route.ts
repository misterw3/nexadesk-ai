import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { encryptSecret } from "@/lib/security/encryption";
import { AI_PROVIDER_PRESETS } from "@/lib/ai/openai-client";
import { getClientIp } from "@/lib/security/rate-limit";
import { isEncryptionConfigured } from "@/lib/env";
import {
  enforceByokAllowed,
  getOrganizationPlan,
  getPlanEntitlements,
} from "@/services/subscription.service";

const saveAiKeySchema = z.object({
  ai_provider: z.enum(["platform", "openai", "gemini", "groq", "custom"]),
  api_key: z.string().trim().optional(),
  ai_base_url: z.string().trim().url().or(z.literal("")).optional(),
  ai_model: z.string().trim().max(120).optional(),
  ai_embedding_model: z.string().trim().max(120).optional(),
});

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const admin = createAdminClient();
    const [{ data, error }, planInfo] = await Promise.all([
      admin
        .from("organizations")
        .select(
          "ai_provider, ai_base_url, ai_model, ai_embedding_model, encrypted_ai_api_key"
        )
        .eq("id", ctx.activeOrganization.id)
        .single(),
      getOrganizationPlan(ctx.activeOrganization.id),
    ]);
    const entitlements = getPlanEntitlements(planInfo.plan);

    if (error) {
      return NextResponse.json({
        ai_provider: "platform",
        ai_base_url: "",
        ai_model: "",
        ai_embedding_model: "",
        hasCustomApiKey: false,
        migrationRequired: true,
        allowByok: entitlements.allowByokAiKey,
        planName: entitlements.planName,
        role: ctx.activeRole,
      });
    }

    return NextResponse.json({
      ai_provider: data.ai_provider || "platform",
      ai_base_url: data.ai_base_url || "",
      ai_model: data.ai_model || "",
      ai_embedding_model: data.ai_embedding_model || "",
      hasCustomApiKey: Boolean(data.encrypted_ai_api_key),
      migrationRequired: false,
      allowByok: entitlements.allowByokAiKey,
      planName: entitlements.planName,
      role: ctx.activeRole,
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
    const parsed = saveAiKeySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data konfigurasi AI tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const admin = createAdminClient();

    if (d.ai_provider === "platform") {
      const { error } = await admin
        .from("organizations")
        .update({
          ai_provider: "platform",
          ai_base_url: null,
          ai_model: null,
          ai_embedding_model: null,
          encrypted_ai_api_key: null,
        })
        .eq("id", ctx.activeOrganization.id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      await recordAuditLog({
        organizationId: ctx.activeOrganization.id,
        actorUserId: ctx.user.id,
        action: "organization.ai_key_reset_to_platform",
        resourceType: "organization",
        resourceId: ctx.activeOrganization.id,
        ipAddress: getClientIp(request.headers),
      });

      return NextResponse.json({
        ai_provider: "platform",
        hasCustomApiKey: false,
      });
    }

    const byokCheck = await enforceByokAllowed(ctx.activeOrganization.id);
    if (!byokCheck.allowed) {
      return NextResponse.json(
        { error: byokCheck.reason, code: "PLAN_LOCKED" },
        { status: 403 }
      );
    }

    if (!isEncryptionConfigured()) {
      return NextResponse.json(
        { error: "ENCRYPTION_KEY belum diatur di server." },
        { status: 500 }
      );
    }

    const preset =
      d.ai_provider === "openai" ||
      d.ai_provider === "gemini" ||
      d.ai_provider === "groq"
        ? AI_PROVIDER_PRESETS[d.ai_provider]
        : null;

    const patch: Record<string, unknown> = {
      ai_provider: d.ai_provider,
      ai_base_url: d.ai_base_url || preset?.baseUrl || null,
      ai_model: d.ai_model || preset?.defaultModel || null,
      ai_embedding_model:
        d.ai_embedding_model || preset?.defaultEmbeddingModel || null,
    };

    if (d.api_key && d.api_key.length >= 10) {
      patch.encrypted_ai_api_key = encryptSecret(d.api_key);
    } else {
      // Ensure org already has a stored key if they didn't submit a new one
      const { data: existing } = await admin
        .from("organizations")
        .select("encrypted_ai_api_key")
        .eq("id", ctx.activeOrganization.id)
        .single();
      if (!existing?.encrypted_ai_api_key) {
        return NextResponse.json(
          { error: "Masukkan API Key (minimal 10 karakter) untuk provider ini." },
          { status: 400 }
        );
      }
    }

    const { error } = await admin
      .from("organizations")
      .update(patch)
      .eq("id", ctx.activeOrganization.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "organization.ai_key_updated",
      resourceType: "organization",
      resourceId: ctx.activeOrganization.id,
      details: { provider: d.ai_provider, model: patch.ai_model },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({
      ai_provider: d.ai_provider,
      ai_base_url: patch.ai_base_url || "",
      ai_model: patch.ai_model || "",
      ai_embedding_model: patch.ai_embedding_model || "",
      hasCustomApiKey: true,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
