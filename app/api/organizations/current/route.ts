import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { updateOrganizationSchema } from "@/lib/validation/schemas";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    return NextResponse.json({
      organization: ctx.activeOrganization,
      role: ctx.activeRole,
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
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const body = await request.json();
    const parsed = updateOrganizationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("organizations")
      .update({
        name: parsed.data.name,
        category: parsed.data.category,
        description: parsed.data.description ?? null,
        website_url: parsed.data.website_url || null,
        phone: parsed.data.phone || null,
        email: parsed.data.email || null,
        address: parsed.data.address || null,
        operating_hours: parsed.data.operating_hours ?? null,
        default_language: parsed.data.default_language ?? "auto",
      })
      .eq("id", ctx.activeOrganization.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "organization.updated",
      resourceType: "organization",
      resourceId: ctx.activeOrganization.id,
      details: { fields: Object.keys(parsed.data) },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ organization: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
