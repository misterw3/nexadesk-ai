import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { createLeadSchema } from "@/lib/validation/schemas";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const supabase = await createClient();
    let query = supabase
      .from("leads")
      .select("*")
      .eq("organization_id", ctx.activeOrganization.id)
      .order("created_at", { ascending: false })
      .limit(200);

    if (
      status === "new" ||
      status === "contacted" ||
      status === "qualified" ||
      status === "converted" ||
      status === "lost"
    ) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ leads: data ?? [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const body = await request.json();
    const parsed = createLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const d = parsed.data;
    const { data, error } = await supabase
      .from("leads")
      .insert({
        organization_id: ctx.activeOrganization.id,
        name: d.name || null,
        email: d.email || null,
        phone: d.phone || null,
        interest: d.interest || null,
        budget: d.budget || null,
        status: d.status,
        source_channel: d.source_channel,
        notes: d.notes || null,
        contact_id: d.contact_id || null,
        conversation_id: d.conversation_id || null,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "lead.created",
      resourceType: "lead",
      resourceId: data.id,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ lead: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
