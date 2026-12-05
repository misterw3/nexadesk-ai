import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AuthError, requireOrgAccess } from "@/lib/security/auth-context";
import { updateLeadSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  try {
    const ctx = await requireOrgAccess();
    const { leadId } = await context.params;
    const body = await request.json();
    const parsed = updateLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("leads")
      .update(parsed.data)
      .eq("id", leadId)
      .eq("organization_id", ctx.activeOrganization.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    return NextResponse.json({ lead: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { leadId } = await context.params;
    const supabase = await createClient();

    await supabase
      .from("leads")
      .delete()
      .eq("id", leadId)
      .eq("organization_id", ctx.activeOrganization.id);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
