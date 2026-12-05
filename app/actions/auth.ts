"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_ORG_COOKIE, getAuthContext } from "@/lib/security/auth-context";

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_ORG_COOKIE);
  redirect("/login");
}

export async function switchOrganizationAction(organizationId: string) {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }

  const isMember = ctx.organizations.some(
    (item) => item.organization.id === organizationId
  );
  if (!isMember) {
    throw new Error("Forbidden: not a member of the selected organization");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  const supabase = await createClient();
  await supabase
    .from("profiles")
    .update({ default_organization_id: organizationId })
    .eq("id", ctx.user.id);
}
