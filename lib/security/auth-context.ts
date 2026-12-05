import { cookies } from "next/headers";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Organization, OrganizationRole, Profile } from "@/types/database";

export const ACTIVE_ORG_COOKIE = "aba_active_org";

export interface AuthContext {
  user: {
    id: string;
    email: string;
  };
  profile: Profile;
  organizations: Array<{
    organization: Organization;
    role: OrganizationRole;
  }>;
  activeOrganization: Organization | null;
  activeRole: OrganizationRole | null;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

/**
 * Resolves the authenticated user, profile, all organizations they belong to,
 * and their active organization securely on the server.
 * NEVER trusts an unverified client-supplied organization_id.
 */
export async function getAuthContext(
  requestedOrgId?: string | null
): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  // Auto-provision profile if user registered before SQL trigger was applied
  if (!profile) {
    try {
      const admin = createAdminClient();
      const { data: created } = await admin
        .from("profiles")
        .upsert(
          {
            id: user.id,
            email: user.email || "",
            full_name:
              (user.user_metadata?.full_name as string | undefined) || "",
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();
      profile = created;
    } catch {
      return null;
    }
  }

  if (!profile) {
    return null;
  }

  const { data: memberships } = await supabase
    .from("organization_members")
    .select("role, organizations(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  const organizations: Array<{
    organization: Organization;
    role: OrganizationRole;
  }> = [];

  if (memberships) {
    for (const m of memberships) {
      const org = (m as unknown as { organizations: Organization | null })
        .organizations;
      if (org) {
        organizations.push({
          organization: org,
          role: m.role as OrganizationRole,
        });
      }
    }
  }

  const cookieStore = await cookies();
  const preferredOrgId =
    requestedOrgId ||
    cookieStore.get(ACTIVE_ORG_COOKIE)?.value ||
    profile.default_organization_id;

  let active = organizations.find((o) => o.organization.id === preferredOrgId);
  if (!active && organizations.length > 0) {
    active = organizations[0];
  }

  return {
    user: {
      id: user.id,
      email: user.email || profile.email,
    },
    profile: profile as Profile,
    organizations,
    activeOrganization: active?.organization ?? null,
    activeRole: active?.role ?? null,
  };
}

/**
 * Requires an authenticated user and an active organization membership.
 * Optionally enforces one of the allowed roles ('owner', 'admin', 'member').
 */
export async function requireOrgAccess(options?: {
  organizationId?: string | null;
  allowedRoles?: OrganizationRole[];
}): Promise<
  AuthContext & {
    activeOrganization: Organization;
    activeRole: OrganizationRole;
  }
> {
  const ctx = await getAuthContext(options?.organizationId);
  if (!ctx) {
    throw new AuthError("Authentication required", 401);
  }

  // If a specific organizationId was requested, verify membership explicitly!
  if (options?.organizationId) {
    const match = ctx.organizations.find(
      (o) => o.organization.id === options.organizationId
    );
    if (!match) {
      throw new AuthError(
        "Forbidden: you do not have access to this organization",
        403
      );
    }
    ctx.activeOrganization = match.organization;
    ctx.activeRole = match.role;
  }

  if (!ctx.activeOrganization || !ctx.activeRole) {
    throw new AuthError("No active organization found. Complete onboarding.", 403);
  }

  if (
    options?.allowedRoles &&
    !options.allowedRoles.includes(ctx.activeRole)
  ) {
    throw new AuthError(
      `Forbidden: requires role ${options.allowedRoles.join(" or ")}`,
      403
    );
  }

  return ctx as AuthContext & {
    activeOrganization: Organization;
    activeRole: OrganizationRole;
  };
}

/**
 * Requires server-verified super-admin status from profiles.is_super_admin.
 */
export async function requireSuperAdmin(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new AuthError("Authentication required", 401);
  }
  if (!ctx.profile.is_super_admin) {
    throw new AuthError("Forbidden: super-admin access required", 403);
  }
  return ctx;
}

/**
 * Pure RBAC helper for unit testing and server-side checks.
 */
export function hasRequiredRole(
  userRole: OrganizationRole | null | undefined,
  allowedRoles: OrganizationRole[]
): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

/**
 * Writes a tamper-resistant audit log entry using the admin client.
 */
export async function recordAuditLog(params: {
  organizationId?: string | null;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      organization_id: params.organizationId ?? null,
      actor_user_id: params.actorUserId ?? null,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId ?? null,
      details: params.details ?? {},
      ip_address: params.ipAddress ?? null,
    });
  } catch {
    // Do not break user flows if audit logging fails in unconfigured environments
  }
}
