import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyXenditCallbackToken } from "@/lib/payments/webhook-security";
import { getServerEnv } from "@/lib/env";

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.XENDIT_WEBHOOK_VERIFICATION_TOKEN) {
    return NextResponse.json(
      { error: "Xendit payment integration is not configured" },
      { status: 503 }
    );
  }

  const token = request.headers.get("x-callback-token");
  if (!verifyXenditCallbackToken(token, env.XENDIT_WEBHOOK_VERIFICATION_TOKEN)) {
    return NextResponse.json({ error: "Invalid callback token" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const externalEventId = String(
    payload.id || payload.external_id || crypto.randomUUID()
  );
  const eventType = String(payload.status || payload.event || "invoice");

  const admin = createAdminClient();
  const { error: dedupErr } = await admin.from("payment_webhook_events").insert({
    provider: "xendit",
    external_event_id: externalEventId,
    event_type: eventType,
    payload,
  });

  if (dedupErr?.code === "23505") {
    return NextResponse.json({ ok: true, status: "duplicate_ignored" });
  }

  return NextResponse.json({ ok: true, status: "recorded" });
}
