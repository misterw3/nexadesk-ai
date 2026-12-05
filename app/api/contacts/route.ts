import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AuthError, requireOrgAccess } from "@/lib/security/auth-context";

export async function GET(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    const supabase = await createClient();
    let query = supabase
      .from("contacts")
      .select("*")
      .eq("organization_id", ctx.activeOrganization.id)
      .order("created_at", { ascending: false })
      .limit(200);

    if (q) {
      query = query.or(
        `full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%,telegram_username.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ contacts: data ?? [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
