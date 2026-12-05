import { describe, it, expect } from "vitest";
import {
  isValidBotTokenFormat,
  maskBotToken,
  verifyTelegramWebhookSecret,
} from "@/lib/telegram/security";
import {
  buildTelegramWebhookUrl,
  normalizeTelegramUpdate,
} from "@/lib/telegram/webhook";
import { sha256Hex } from "@/lib/security/encryption";
import {
  evaluateLimit,
  getPlanEntitlements,
} from "@/services/subscription.service";
import {
  createLeadSchema,
  onboardingSchema,
  widgetChatRequestSchema,
} from "@/lib/validation/schemas";

describe("Telegram Integration, Validation & Subscription Limits", () => {
  it("validates and masks Telegram BotFather tokens", () => {
    const valid = "123456789:AAH_valid_bot_token_example_987654";
    expect(isValidBotTokenFormat(valid)).toBe(true);
    expect(isValidBotTokenFormat("invalid-token")).toBe(false);
    expect(maskBotToken(valid)).toBe("123456789:****7654");
  });

  it("verifies Telegram webhook secret header against SHA-256 hash", () => {
    const secret = "super-random-webhook-secret-token";
    const hash = sha256Hex(secret);
    expect(verifyTelegramWebhookSecret(secret, hash)).toBe(true);
    expect(verifyTelegramWebhookSecret("wrong-secret", hash)).toBe(false);
    expect(verifyTelegramWebhookSecret(null, hash)).toBe(false);
  });

  it("builds webhook URLs and normalizes text, /start, and unsupported Telegram updates", () => {
    expect(
      buildTelegramWebhookUrl("https://app.example.com/", "conn-123")
    ).toBe("https://app.example.com/api/webhooks/telegram/conn-123");

    const textUpdate = normalizeTelegramUpdate({
      update_id: 1001,
      message: {
        message_id: 10,
        date: 1700000000,
        chat: { id: 555, type: "private" },
        from: { id: 777, is_bot: false, first_name: "Siti", username: "siti_id" },
        text: "Apakah ada promo hari ini?",
      },
    });
    expect(textUpdate?.kind).toBe("text");
    expect(textUpdate?.telegramUserId).toBe("777");
    expect(textUpdate?.displayName).toBe("Siti");

    const startUpdate = normalizeTelegramUpdate({
      update_id: 1002,
      message: {
        message_id: 11,
        date: 1700000001,
        chat: { id: 555, type: "private" },
        from: { id: 777, is_bot: false, first_name: "Siti" },
        text: "/start",
      },
    });
    expect(startUpdate?.kind).toBe("start_command");

    const stickerUpdate = normalizeTelegramUpdate({
      update_id: 1003,
      message: {
        message_id: 12,
        date: 1700000002,
        chat: { id: 555, type: "private" },
        from: { id: 777, is_bot: false, first_name: "Siti" },
        sticker: { file_id: "abc" },
      },
    });
    expect(stickerUpdate?.kind).toBe("unsupported");
    expect(stickerUpdate?.unsupportedType).toBe("sticker");
  });

  it("enforces subscription usage limits accurately", () => {
    const allowed = evaluateLimit(2, 5, "chatbots", "Professional");
    expect(allowed.allowed).toBe(true);

    const blocked = evaluateLimit(1, 1, "chatbots", "Starter");
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain("Starter plan limit reached");

    const starterEnt = getPlanEntitlements({
      code: "starter",
      name: "Starter",
      max_chatbots: 1,
      max_documents: 15,
      max_team_members: 3,
      max_monthly_conversations: 1000,
      max_monthly_ai_tokens: 750000,
      max_telegram_connections: 1,
      allow_widget_customization: false,
    });
    expect(starterEnt.allowWhatsAppCloud).toBe(false);
    expect(starterEnt.maxWhatsAppConnections).toBe(0);
    expect(starterEnt.allowWidgetCustomization).toBe(false);
    expect(starterEnt.allowByokAiKey).toBe(false);

    const proEnt = getPlanEntitlements({
      code: "professional",
      name: "Professional",
      max_chatbots: 5,
      max_documents: 100,
      max_team_members: 15,
      max_monthly_conversations: 10000,
      max_monthly_ai_tokens: 5000000,
      max_telegram_connections: 5,
      allow_widget_customization: true,
    });
    expect(proEnt.allowWhatsAppCloud).toBe(true);
    expect(proEnt.maxWhatsAppConnections).toBe(3);
    expect(proEnt.allowWidgetCustomization).toBe(true);
    expect(proEnt.allowByokAiKey).toBe(true);
    expect(proEnt.allowPrioritySupport).toBe(false);

    const entEnt = getPlanEntitlements({
      code: "enterprise",
      name: "Enterprise",
      max_chatbots: 25,
      max_documents: 1000,
      max_team_members: 100,
      max_monthly_conversations: 100000,
      max_monthly_ai_tokens: 30000000,
      max_telegram_connections: 25,
      allow_widget_customization: true,
    });
    expect(entEnt.maxWhatsAppConnections).toBe(25);
    expect(entEnt.allowPrioritySupport).toBe(true);
  });

  it("validates onboarding, widget chat, and lead payloads with Zod", () => {
    expect(
      onboardingSchema.safeParse({
        businessName: "Kopi Senja",
        category: "restaurant_cafe",
        description: "Specialty Indonesian coffee shop in South Jakarta.",
        assistantName: "Senja AI",
        primaryChannel: "both",
      }).success
    ).toBe(true);

    expect(
      widgetChatRequestSchema.safeParse({
        chatbotId: "cb_123456",
        visitorId: "vis_99999",
        message: "x".repeat(2500), // exceeds 2000 char limit
      }).success
    ).toBe(false);

    expect(
      createLeadSchema.safeParse({
        name: "Andi",
        email: "andi@example.com",
        status: "new",
        source_channel: "telegram",
      }).success
    ).toBe(true);
  });
});
