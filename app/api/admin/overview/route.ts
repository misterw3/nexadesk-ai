import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { AuthError, requireSuperAdmin } from "@/lib/security/auth-context";
import { getIntegrationStatus } from "@/lib/env";

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = createAdminClient();

    const [orgsRes, usersRes, subsRes, plansRes, usageRes, auditRes] =
      await Promise.all([
        admin
          .from("organizations")
          .select("id, name, slug, category, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        admin
          .from("profiles")
          .select("id, email, full_name, is_super_admin, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        admin
          .from("subscriptions")
          .select("*, organizations(name), subscription_plans(name, code)")
          .order("created_at", { ascending: false })
          .limit(100),
        admin
          .from("subscription_plans")
          .select("*")
          .order("price_monthly_idr", { ascending: true }),
        admin.from("usage_records").select("total_tokens, event_type"),
        admin
          .from("audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    const totalTokens = (usageRes.data ?? []).reduce(
      (sum, row) => sum + (row.total_tokens || 0),
      0
    );

    return NextResponse.json({
      organizations: orgsRes.data ?? [],
      users: usersRes.data ?? [],
      subscriptions: subsRes.data ?? [],
      plans: plansRes.data ?? [],
      auditLogs: auditRes.data ?? [],
      platformUsage: {
        totalOrganizations: (orgsRes.data ?? []).length,
        totalUsers: (usersRes.data ?? []).length,
        totalAiTokens: totalTokens,
        totalUsageEvents: (usageRes.data ?? []).length,
      },
      health: getIntegrationStatus(),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireSuperAdmin();
    const body = await request.json();
    const planId = String(body.planId || "");
    if (!planId) {
      return NextResponse.json({ error: "planId is required" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("subscription_plans")
      .update({
        max_chatbots: Number(body.max_chatbots),
        max_documents: Number(body.max_documents),
        max_team_members: Number(body.max_team_members),
        max_monthly_conversations: Number(body.max_monthly_conversations),
        max_monthly_ai_tokens: Number(body.max_monthly_ai_tokens),
        max_telegram_connections: Number(body.max_telegram_connections),
      })
      .eq("id", planId)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ plan: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
