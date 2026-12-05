import { NextResponse } from "next/server";
import { processTelegramWebhookUpdate } from "@/services/telegram.service";
import type { TelegramUpdate } from "@/lib/telegram/types";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: { params: Promise<{ connectionId: string }> }
) {
  const { connectionId } = await context.params;

  if (!UUID_REGEX.test(connectionId)) {
    return NextResponse.json({ error: "Invalid connection ID" }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(`tg-webhook:${connectionId}:${ip}`, {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
  if (!secretHeader) {
    return NextResponse.json(
      { error: "Missing webhook secret token" },
      { status: 401 }
    );
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  if (typeof update?.update_id !== "number") {
    return NextResponse.json(
      { error: "Invalid Telegram update payload" },
      { status: 400 }
    );
  }

  const result = await processTelegramWebhookUpdate({
    connectionId,
    secretHeader,
    update,
  });

  return NextResponse.json(
    { ok: result.ok, status: result.status },
    { status: result.httpStatus }
  );
}
