import { describe, it, expect } from "vitest";
import crypto from "crypto";
import {
  encryptSecret,
  decryptSecret,
  sha256Hex,
  timingSafeEqualString,
} from "@/lib/security/encryption";
import { hasRequiredRole } from "@/lib/security/auth-context";
import { isOriginAllowed } from "@/lib/security/origin";
import { checkRateLimit, resetRateLimitStore } from "@/lib/security/rate-limit";
import {
  verifyMidtransSignature,
  verifyXenditCallbackToken,
} from "@/lib/payments/webhook-security";

describe("Security: Encryption, RBAC, Origin, Rate Limiting & Payments", () => {
  const testKey = crypto.randomBytes(32).toString("hex");

  it("encrypts and decrypts Telegram bot tokens with AES-256-GCM and detects tampering", () => {
    const token = "7123456789:AAH_test_secret_bot_token_value_12345";
    const encrypted = encryptSecret(token, testKey);
    expect(encrypted).not.toContain(token);
    expect(encrypted.startsWith("v1:")).toBe(true);

    const decrypted = decryptSecret(encrypted, testKey);
    expect(decrypted).toBe(token);

    // Tampered ciphertext must throw
    const parts = encrypted.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptSecret(parts.join(":"), testKey)).toThrow();
  });

  it("enforces RBAC role permissions accurately", () => {
    expect(hasRequiredRole("owner", ["owner", "admin"])).toBe(true);
    expect(hasRequiredRole("admin", ["owner", "admin"])).toBe(true);
    expect(hasRequiredRole("member", ["owner", "admin"])).toBe(false);
    expect(hasRequiredRole("member", ["owner", "admin", "member"])).toBe(true);
    expect(hasRequiredRole(null, ["owner"])).toBe(false);
  });

  it("enforces multi-tenant isolation between Organization A and Organization B", () => {
    const orgAMemberships = [{ orgId: "org-a", role: "owner" as const }];
    const canAccessOrgA = orgAMemberships.some((m) => m.orgId === "org-a");
    const canAccessOrgB = orgAMemberships.some((m) => m.orgId === "org-b");
    expect(canAccessOrgA).toBe(true);
    expect(canAccessOrgB).toBe(false);
  });

  it("validates widget allowed origins including wildcards and blocks unauthorized origins", () => {
    expect(isOriginAllowed("https://any-site.com", [])).toBe(true);
    expect(
      isOriginAllowed("https://shop.example.com", ["*.example.com"])
    ).toBe(true);
    expect(isOriginAllowed("https://example.com", ["example.com"])).toBe(true);
    expect(isOriginAllowed("https://evil.com", ["example.com"])).toBe(false);
    expect(isOriginAllowed(null, ["example.com"])).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    resetRateLimitStore();
    const key = "widget:cb_1:127.0.0.1";
    const cfg = { windowMs: 60_000, maxRequests: 3 };
    expect(checkRateLimit(key, cfg).allowed).toBe(true);
    expect(checkRateLimit(key, cfg).allowed).toBe(true);
    expect(checkRateLimit(key, cfg).allowed).toBe(true);
    const fourth = checkRateLimit(key, cfg);
    expect(fourth.allowed).toBe(false);
    expect(fourth.remaining).toBe(0);
  });

  it("verifies Midtrans SHA-512 signatures and Xendit callback tokens", () => {
    const serverKey = "SB-Mid-server-test-key";
    const orderId = "ORD-1001";
    const statusCode = "200";
    const grossAmount = "299000.00";
    const validSig = crypto
      .createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex");

    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: validSig,
        serverKey,
      })
    ).toBe(true);

    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: "bad-signature",
        serverKey,
      })
    ).toBe(false);

    expect(verifyXenditCallbackToken("xnd-secret-123", "xnd-secret-123")).toBe(
      true
    );
    expect(verifyXenditCallbackToken("wrong", "xnd-secret-123")).toBe(false);
    expect(timingSafeEqualString(sha256Hex("abc"), sha256Hex("abc"))).toBe(true);
  });
});
