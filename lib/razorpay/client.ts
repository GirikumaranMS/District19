import crypto from "crypto";

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
}

export interface RazorpayOrderResponse {
  id: string;
  entity: "order";
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
}

export function getRazorpayConfig(): RazorpayConfig | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    return null;
  }
  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  return Boolean(getRazorpayConfig());
}

/**
 * Converts INR rupees to integer paise (₹1 = 100 paise).
 */
export function toRazorpayPaise(amountInr: number): number {
  return Math.max(0, Math.round((amountInr + Number.EPSILON) * 100));
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  try {
    const a = Buffer.from(expectedHex.trim().toLowerCase(), "hex");
    const b = Buffer.from(actualHex.trim().toLowerCase(), "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Creates a Razorpay Standard Checkout order on the server using Basic Auth.
 */
export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const config = getRazorpayConfig();
  if (!config) {
    throw new Error("RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing on the server.");
  }

  const authHeader = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: "INR",
      receipt: params.receipt.slice(0, 40),
      payment_capture: 1,
      notes: params.notes ?? {},
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Razorpay orders API failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as RazorpayOrderResponse;
}

/**
 * Verifies Razorpay Checkout handler HMAC-SHA256 signature:
 * HMAC_SHA256(key_secret, `${razorpayOrderId}|${razorpayPaymentId}`)
 */
export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const config = getRazorpayConfig();
  if (!config) return false;
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = params;
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) return false;

  const expected = crypto
    .createHmac("sha256", config.keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  return timingSafeHexEqual(expected, razorpaySignature);
}

/**
 * Verifies incoming Razorpay webhook `x-razorpay-signature` header using raw body.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret?: string | null
): boolean {
  const secret = webhookSecret?.trim() || process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader || !rawBody) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  return timingSafeHexEqual(expected, signatureHeader);
}
