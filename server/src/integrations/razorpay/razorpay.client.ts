import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/api-response.js";

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
}

export interface RazorpayGateway {
  isConfigured(): boolean;
  getPublicKeyId(): string;
  createOrder(params: {
    amountPaise: number;
    currency: "INR";
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrderResponse>;
  refundPayment(params: {
    razorpayPaymentId: string;
    amountPaise: number;
    notes?: Record<string, string>;
  }): Promise<{ id: string; amount: number; status: string }>;
}

export function safeHexEquals(expectedHex: string, receivedHex: string): boolean {
  const a = Buffer.from(expectedHex.trim().toLowerCase(), "utf8");
  const b = Buffer.from(receivedHex.trim().toLowerCase(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyCheckoutSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
  secret = env.RAZORPAY_KEY_SECRET
): boolean {
  if (!secret) return false;
  const expected = createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");
  return safeHexEquals(expected, razorpaySignature);
}

export function verifyWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  webhookSecret = env.RAZORPAY_WEBHOOK_SECRET
): boolean {
  if (!webhookSecret || !signatureHeader || !rawBody?.length) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeHexEquals(expected, signatureHeader);
}

export class LiveRazorpayGateway implements RazorpayGateway {
  private client: Razorpay | null = null;

  isConfigured(): boolean {
    return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
  }

  getPublicKeyId(): string {
    return env.RAZORPAY_KEY_ID ?? "";
  }

  private getClient(): Razorpay {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      throw new AppError(
        503,
        "RAZORPAY_NOT_CONFIGURED",
        "Razorpay API keys are not configured on this server."
      );
    }
    if (!this.client) {
      this.client = new Razorpay({
        key_id: env.RAZORPAY_KEY_ID,
        key_secret: env.RAZORPAY_KEY_SECRET,
      });
    }
    return this.client;
  }

  async createOrder(params: {
    amountPaise: number;
    currency: "INR";
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrderResponse> {
    const rzp = this.getClient();
    const res = await rzp.orders.create({
      amount: params.amountPaise,
      currency: params.currency,
      receipt: params.receipt,
      notes: params.notes,
    });
    return {
      id: String(res.id),
      amount: Number(res.amount),
      currency: String(res.currency),
      receipt: String(res.receipt ?? params.receipt),
    };
  }

  async refundPayment(params: {
    razorpayPaymentId: string;
    amountPaise: number;
    notes?: Record<string, string>;
  }): Promise<{ id: string; amount: number; status: string }> {
    const rzp = this.getClient();
    const res = await rzp.payments.refund(params.razorpayPaymentId, {
      amount: params.amountPaise,
      notes: params.notes,
    });
    return {
      id: String(res.id),
      amount: Number(res.amount ?? params.amountPaise),
      status: String(res.status ?? "processed"),
    };
  }
}
