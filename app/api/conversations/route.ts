import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AuthError, requireOrgAccess } from "@/lib/security/auth-context";

export async function GET(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const { searchParams } = new URL(request.url);
    const channel = searchParams.get("channel");
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();

    const supabase = await createClient();
    let query = supabase
      .from("conversations")
      .select(
        "*, contacts(id, full_name, email, phone, telegram_username, telegram_user_id), chatbots(id, name, public_id)"
      )
      .eq("organization_id", ctx.activeOrganization.id)
      .order("last_message_at", { ascending: false })
      .limit(100);

    if (
      channel === "website" ||
      channel === "telegram" ||
      channel === "whatsapp"
    ) {
      query = query.eq("channel", channel);
    }
    if (status === "open" || status === "waiting" || status === "resolved") {
      query = query.eq("status", status);
    }
    if (q) {
      query = query.ilike("last_message_preview", `%${q}%`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      conversations: data ?? [],
      currentUserId: ctx.user.id,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
