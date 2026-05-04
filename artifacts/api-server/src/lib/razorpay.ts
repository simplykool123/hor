import Razorpay from "razorpay";
import crypto from "node:crypto";

let _client: Razorpay | null = null;

function getCredentials(): { keyId: string; keySecret: string } {
  const keyId = process.env["RAZORPAY_KEY_ID"];
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];

  if (!keyId || !keySecret) {
    throw new Error(
      "Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
    );
  }

  return { keyId, keySecret };
}

export function getRazorpayClient(): Razorpay {
  if (_client) return _client;
  const { keyId, keySecret } = getCredentials();
  _client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return _client;
}

export function getRazorpayKeyId(): string {
  return getCredentials().keyId;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env["RAZORPAY_KEY_ID"] && process.env["RAZORPAY_KEY_SECRET"],
  );
}

/**
 * Verifies the Razorpay payment signature using HMAC SHA256.
 * Per Razorpay docs: signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret)
 */
export function verifyPaymentSignature(args: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): boolean {
  const { keySecret } = getCredentials();
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${args.razorpay_order_id}|${args.razorpay_payment_id}`)
    .digest("hex");

  // Constant-time comparison.
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(args.razorpay_signature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
