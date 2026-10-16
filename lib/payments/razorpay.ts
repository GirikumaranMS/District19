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
        console.error("Razorpay API error, falling back to simulator:", err);
      }
    }

    // Default: High-fidelity Simulator for local development & testing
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
   * Verify Razorpay Payment Signature
   */
  verifyPaymentSignature(params: VerifyPaymentParams): boolean {
    // If simulator order
    if (params.razorpayOrderId.startsWith("order_sim_") || !this.isLive) {
      return true;
    }

    try {
      const generatedSignature = crypto
        .createHmac("sha256", this.keySecret)
        .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
        .digest("hex");

      return generatedSignature === params.razorpaySignature;
    } catch (err) {
      console.error("Error verifying payment signature:", err);
      return false;
    }
  }

  /**
   * Verify Razorpay Webhook Signature
   */
  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.webhookSecret) return true;

    try {
      const expectedSignature = crypto
        .createHmac("sha256", this.webhookSecret)
        .update(rawBody)
        .digest("hex");

      return expectedSignature === signature;
    } catch (err) {
      console.error("Error verifying webhook signature:", err);
      return false;
    }
  }
}

export const razorpayClient = new RazorpayClient();
