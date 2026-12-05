import { describe, it, expect } from "vitest";
import crypto from "crypto";
import {
  buildWhatsAppWebhookUrl,
  verifyWhatsAppSignature,
  verifyWhatsAppVerifyToken,
} from "@/lib/whatsapp/security";
import { sha256Hex } from "@/lib/security/encryption";

describe("WhatsApp Cloud API Security", () => {
  it("verifies Meta GET webhook verify_token in constant time", () => {
    const token = "nxd_wa_super_secret_verify_token";
    const hash = sha256Hex(token);
    expect(verifyWhatsAppVerifyToken(token, hash)).toBe(true);
    expect(verifyWhatsAppVerifyToken("wrong", hash)).toBe(false);
    expect(verifyWhatsAppVerifyToken(null, hash)).toBe(false);
  });

  it("verifies Meta X-Hub-Signature-256 HMAC signature", () => {
    const appSecret = "meta_app_secret_12345";
    const rawBody = JSON.stringify({ object: "whatsapp_business_account" });
    const sig =
      "sha256=" +
      crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");

    expect(verifyWhatsAppSignature(rawBody, sig, appSecret)).toBe(true);
    expect(verifyWhatsAppSignature(rawBody, "sha256=deadbeef", appSecret)).toBe(
      false
    );
    expect(verifyWhatsAppSignature(rawBody, null, appSecret)).toBe(false);
  });

  it("builds clean HTTPS webhook URL", () => {
    expect(
      buildWhatsAppWebhookUrl("https://app.example.com/", "conn-wa-1")
    ).toBe("https://app.example.com/api/webhooks/whatsapp/conn-wa-1");
  });
});
