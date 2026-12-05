import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { inviteMemberSchema, organizationRoleEnum } from "@/lib/validation/schemas";
import { getClientIp } from "@/lib/security/rate-limit";
import { enforceTeamMemberLimit } from "@/services/subscription.service";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("organization_members")
      .select(
        "*, profiles!organization_members_user_id_fkey(id, email, full_name, avatar_url)"
      )
      .eq("organization_id", ctx.activeOrganization.id)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ members: data ?? [], currentRole: ctx.activeRole });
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
    const parsed = inviteMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const limitCheck = await enforceTeamMemberLimit(ctx.activeOrganization.id);
    if (!limitCheck.allowed) {
      return NextResponse.json({ error: limitCheck.reason }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: targetProfile } = await admin
      .from("profiles")
      .select("id, email, full_name")
      .eq("email", parsed.data.email.toLowerCase())
      .maybeSingle();

    if (!targetProfile) {
      return NextResponse.json(
        {
          error:
            "No registered user found with that email. Ask them to register first, then add them to the organization.",
        },
        { status: 404 }
      );
    }

    const { data: member, error } = await admin
      .from("organization_members")
      .insert({
        organization_id: ctx.activeOrganization.id,
        user_id: targetProfile.id,
        role: parsed.data.role,
        invited_by: ctx.user.id,
      })
      .select(
        "*, profiles!organization_members_user_id_fkey(id, email, full_name, avatar_url)"
      )
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "User is already a member of this organization" },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "member.added",
      resourceType: "organization_member",
      resourceId: member.id,
      details: { email: parsed.data.email, role: parsed.data.role },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner"] });
    const body = await request.json();
    const memberId = String(body.memberId || "");
    const roleParsed = organizationRoleEnum.safeParse(body.role);

    if (!memberId || !roleParsed.success) {
      return NextResponse.json({ error: "Invalid memberId or role" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("organization_members")
      .update({ role: roleParsed.data })
      .eq("id", memberId)
      .eq("organization_id", ctx.activeOrganization.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ member: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get("memberId");
    if (!memberId) {
      return NextResponse.json({ error: "memberId is required" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("organization_members")
      .select("id, user_id, role")
      .eq("id", memberId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    if (existing.role === "owner") {
      return NextResponse.json(
        { error: "Cannot remove an organization owner" },
        { status: 400 }
      );
    }

    await admin
      .from("organization_members")
      .delete()
      .eq("id", memberId)
      .eq("organization_id", ctx.activeOrganization.id);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
