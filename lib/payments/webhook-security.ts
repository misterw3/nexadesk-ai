import crypto from "crypto";
import { timingSafeEqualString } from "@/lib/security/encryption";

/**
 * Verifies Midtrans webhook signature_key:
 * SHA512(order_id + status_code + gross_amount + serverKey)
 */
export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey: string;
}): boolean {
  if (!params.serverKey || !params.signatureKey) return false;
  const expected = crypto
    .createHash("sha512")
    .update(
      `${params.orderId}${params.statusCode}${params.grossAmount}${params.serverKey}`,
      "utf8"
    )
    .digest("hex");
  return timingSafeEqualString(expected, params.signatureKey);
}

/**
 * Verifies Xendit webhook callback verification token (x-callback-token).
 */
export function verifyXenditCallbackToken(
  incomingToken: string | null,
  expectedToken: string | undefined
): boolean {
  if (!incomingToken || !expectedToken) return false;
  return timingSafeEqualString(incomingToken, expectedToken);
}
