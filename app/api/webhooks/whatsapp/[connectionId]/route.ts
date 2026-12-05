import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyWhatsAppVerifyToken } from "@/lib/whatsapp/security";
import { processWhatsAppWebhook } from "@/services/whatsapp.service";
import type { WhatsAppWebhookPayload } from "@/lib/whatsapp/types";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ connectionId: string }> }
) {
  const { connectionId } = await context.params;
  if (!UUID_REGEX.test(connectionId)) {
    return new NextResponse("Invalid connection ID", { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode !== "subscribe" || !token || !challenge) {
    return new NextResponse("Missing verification parameters", { status: 400 });
  }

  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("whatsapp_connections")
    .select("verify_token_hash")
    .eq("id", connectionId)
    .maybeSingle();

  if (!conn || !verifyWhatsAppVerifyToken(token, conn.verify_token_hash)) {
    return new NextResponse("Forbidden: invalid verify token", { status: 403 });
  }

  return new NextResponse(challenge, {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}

/**
 * Meta WhatsApp Cloud API Webhook Event Receiver (POST).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ connectionId: string }> }
) {
  const { connectionId } = await context.params;
  if (!UUID_REGEX.test(connectionId)) {
    return NextResponse.json({ error: "Invalid connection ID" }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(`wa-webhook:${connectionId}:${ip}`, {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const rawBody = await request.text();
  let payload: WhatsAppWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const signatureHeader = request.headers.get("x-hub-signature-256");

  const result = await processWhatsAppWebhook({
    connectionId,
    rawBody,
    signatureHeader,
    payload,
  });

  return NextResponse.json(
    { ok: result.ok, status: result.status },
    { status: result.httpStatus }
  );
}
