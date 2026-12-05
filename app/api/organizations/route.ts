import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/server";
import {
  ACTIVE_ORG_COOKIE,
  getAuthContext,
  recordAuditLog,
} from "@/lib/security/auth-context";
import { onboardingSchema } from "@/lib/validation/schemas";
import { getClientIp } from "@/lib/security/rate-limit";

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "business"}-${suffix}`;
}

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    organizations: ctx.organizations,
    activeOrganization: ctx.activeOrganization,
    activeRole: ctx.activeRole,
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const admin = createAdminClient();

    // 1. Create Organization
    const { data: org, error: orgError } = await admin
      .from("organizations")
      .insert({
        name: data.businessName,
        slug: slugify(data.businessName),
        category: data.category,
        description: data.description,
        onboarding_completed: true,
        created_by: ctx.user.id,
      })
      .select("*")
      .single();

    if (orgError || !org) {
      return NextResponse.json(
        { error: orgError?.message || "Failed to create organization" },
        { status: 500 }
      );
    }

    // 2. Assign current user as Owner
    const { error: memberError } = await admin
      .from("organization_members")
      .insert({
        organization_id: org.id,
        user_id: ctx.user.id,
        role: "owner",
      });

    if (memberError) {
      return NextResponse.json(
        { error: memberError.message },
        { status: 500 }
      );
    }

    // 3. Create default Chatbot
    const { data: chatbot, error: botError } = await admin
      .from("chatbots")
      .insert({
        organization_id: org.id,
        name: data.assistantName,
        description: `Primary AI assistant for ${data.businessName}`,
        primary_channel: data.primaryChannel,
        is_active: true,
      })
      .select("*")
      .single();

    if (botError || !chatbot) {
      return NextResponse.json(
        { error: botError?.message || "Failed to create chatbot" },
        { status: 500 }
      );
    }

    // 4. Create default Chatbot Settings
    await admin.from("chatbot_settings").insert({
      organization_id: org.id,
      chatbot_id: chatbot.id,
      system_prompt: `You are ${data.assistantName}, the official AI business assistant for ${data.businessName}. Help customers accurately using verified business knowledge, support Indonesian and English naturally, collect leads politely when relevant, and never invent prices or policies.`,
      welcome_message: `Hello! I'm ${data.assistantName} from ${data.businessName}. How can I help you today?`,
      fallback_message:
        "I don't have verified information on that right now. Would you like me to connect you with our human team?",
    });

    // 5. Create default Widget Configuration
    await admin.from("widget_configurations").insert({
      organization_id: org.id,
      chatbot_id: chatbot.id,
      enabled: data.primaryChannel !== "telegram",
      title: data.assistantName,
      subtitle: `${data.businessName} AI Support`,
      welcome_message: `Hi! Welcome to ${data.businessName}. Ask me anything!`,
      primary_color: "#7c3aed",
      position: "bottom-right",
      allowed_domains: [],
    });

    // 6. Assign Starter Subscription if plans exist
    const { data: starterPlan } = await admin
      .from("subscription_plans")
      .select("id")
      .eq("code", "starter")
      .maybeSingle();

    if (starterPlan) {
      await admin.from("subscriptions").insert({
        organization_id: org.id,
        plan_id: starterPlan.id,
        status: "trialing",
        payment_provider: "manual",
      });
    }

    // 7. Update user's default organization and active cookie
    await admin
      .from("profiles")
      .update({ default_organization_id: org.id })
      .eq("id", ctx.user.id);

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_ORG_COOKIE, org.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    // 8. Optional initial pasted knowledge document
    let initialDocumentId: string | null = null;
    if (data.initialKnowledgeText && data.initialKnowledgeText.trim().length > 20) {
      const title =
        data.initialKnowledgeTitle?.trim() || `${data.businessName} Overview`;
      const content = data.initialKnowledgeText.trim();
      const { data: doc } = await admin
        .from("knowledge_documents")
        .insert({
          organization_id: org.id,
          chatbot_id: chatbot.id,
          title,
          file_name: "initial-knowledge.txt",
          file_type: "text/plain",
          file_size: Buffer.byteLength(content, "utf8"),
          storage_path: `${org.id}/inline/initial-knowledge.txt`,
          status: "pending",
          uploaded_by: ctx.user.id,
        })
        .select("id")
        .single();
      initialDocumentId = doc?.id ?? null;
    }

    await recordAuditLog({
      organizationId: org.id,
      actorUserId: ctx.user.id,
      action: "organization.created",
      resourceType: "organization",
      resourceId: org.id,
      details: { name: org.name, category: org.category, chatbotId: chatbot.id },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json(
      {
        organization: org,
        chatbot,
        initialDocumentId,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create organization",
      },
      { status: 500 }
    );
  }
}
