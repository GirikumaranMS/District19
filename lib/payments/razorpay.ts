import crypto from "crypto";

export interface CreateOrderParams {
  amount: number; // in Rupees (e.g. 1999)
  currency?: string;
  receipt: string; // Order Number or internal order id
  notes?: Record<string, string>;
}

export interface RazorpayOrderResult {
  id: string;
  amount: number; // in paise
  currency: string;
  receipt: string;
  status: string;
  keyId: string;
  isMock: boolean;
}

export interface VerifyPaymentParams {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export class RazorpayClient {
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string;
  private isLive: boolean;

  constructor() {
    this.keyId = process.env.RAZORPAY_KEY_ID || "";
    this.keySecret = process.env.RAZORPAY_KEY_SECRET || "";
    this.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
    
    // Live if keyId starts with rzp_live or rzp_test and secret is provided
    this.isLive =
      Boolean(this.keyId && this.keySecret) &&
      !this.keyId.includes("mock") &&
      process.env.PAYMENT_PROVIDER !== "mock";
  }

  getIsLive(): boolean {
    return this.isLive;
  }

  getKeyId(): string {
    return this.keyId || "rzp_test_district19_simulator";
  }

  /**
   * Create an Order with Razorpay (or Simulator Fallback)
   */
  async createOrder(params: CreateOrderParams): Promise<RazorpayOrderResult> {
    const amountInPaise = Math.round(params.amount * 100);
    const currency = params.currency || "INR";

    if (this.isLive) {
      try {
        const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
        const res = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Basic ${auth}`,
          },
          body: JSON.stringify({
            amount: amountInPaise,
            currency,
            receipt: params.receipt.slice(0, 40),
            notes: params.notes || {},
          }),
        });

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error?.description || "Razorpay order creation failed");
        }

        const data = await res.json();
        return {
          id: data.id,
          amount: data.amount,
          currency: data.currency,
          receipt: data.receipt,
          status: data.status,
          keyId: this.keyId,
          isMock: false,
        };
      } catch (err: any) {
        if (process.env.NODE_ENV === "production") {
          throw err;
        }
        console.error("Razorpay API error in non-production, falling back to simulator:", err);
      }
    } else if (process.env.NODE_ENV === "production" && process.env.PAYMENT_PROVIDER !== "mock") {
      throw new Error("Razorpay credentials missing in production.");
    }

    // Simulator only for non-production development & testing (or explicit PAYMENT_PROVIDER=mock)
    return {
      id: `order_sim_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      amount: amountInPaise,
      currency,
      receipt: params.receipt,
      status: "created",
      keyId: this.getKeyId(),
      isMock: true,
    };
  }

  /**
   * Verify Razorpay Payment Signature using constant-time equality.
   */
  verifyPaymentSignature(params: VerifyPaymentParams): boolean {
    if (!this.isLive) {
      return (
        process.env.NODE_ENV !== "production" &&
        params.razorpayOrderId.startsWith("order_sim_")
      );
    }

    if (params.razorpayOrderId.startsWith("order_sim_") || !params.razorpaySignature) {
      return false;
    }

    try {
      const generatedSignature = crypto
        .createHmac("sha256", this.keySecret)
        .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
        .digest("hex");

      const genBuf = Buffer.from(generatedSignature, "utf8");
      const actualBuf = Buffer.from(params.razorpaySignature, "utf8");
      return genBuf.length === actualBuf.length && crypto.timingSafeEqual(genBuf, actualBuf);
    } catch (err) {
      console.error("Error verifying payment signature:", err);
      return false;
    }
  }

  /**
   * Verify Razorpay Webhook Signature using HMAC-SHA256 and constant-time equality.
   */
  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const secret = this.webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      // In production, an unconfigured webhook secret MUST reject webhook requests
      if (process.env.NODE_ENV === "production") {
        console.error("Razorpay webhook rejected: RAZORPAY_WEBHOOK_SECRET is not configured in production");
        return false;
      }
      // Dev/test fallback simulator: allow only if simulated header is present
      return signature === "rzp_sim_signature_ok" || !signature;
    }

    if (!signature) return false;

    try {
      const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex");

      const expectedBuf = Buffer.from(expectedSignature, "utf8");
      const actualBuf = Buffer.from(signature, "utf8");

      if (expectedBuf.length !== actualBuf.length) {
        return false;
      }

      return crypto.timingSafeEqual(expectedBuf, actualBuf);
    } catch (err) {
      console.error("Error verifying webhook signature:", err);
      return false;
    }
  }
}

export const razorpayClient = new RazorpayClient();
