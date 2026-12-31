import { getStripeClient, isStripeConfigured, toStripePaise } from "@/lib/stripe/client";

export interface CreatePaymentIntentParams {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency?: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  successUrl?: string;
  cancelUrl?: string;
}

export interface PaymentVerificationParams {
  sessionId: string;
}

export interface PaymentResult {
  success: boolean;
  transactionId: string;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  status: "COMPLETED" | "PENDING" | "FAILED";
  provider: "stripe" | "cod";
  message?: string;
}

export class PaymentProvider {
  isLive(): boolean {
    return isStripeConfigured();
  }

  async createCheckoutSession(params: CreatePaymentIntentParams) {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: params.customerEmail,
      line_items: [
        {
          price_data: {
            currency: (params.currency || "INR").toLowerCase(),
            product_data: {
              name: `District19 Order #${params.orderNumber}`,
            },
            unit_amount: toStripePaise(params.amount),
          },
          quantity: 1,
        },
      ],
      metadata: {
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        customerName: params.customerName,
      },
      success_url:
        params.successUrl ||
        `${appUrl}/order-confirmation/${params.orderNumber}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: params.cancelUrl || `${appUrl}/checkout?cancelled=1`,
    });

    return {
      provider: "stripe" as const,
      sessionId: session.id,
      checkoutUrl: session.url,
      amountPaise: toStripePaise(params.amount),
      currency: "INR",
    };
  }

  async verifyCheckoutSession(params: PaymentVerificationParams): Promise<PaymentResult> {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(params.sessionId);
    const paid = session.payment_status === "paid";

    return {
      success: paid,
      transactionId:
        typeof session.payment_intent === "string" ? session.payment_intent : session.id,
      stripeSessionId: session.id,
      stripePaymentIntentId:
        typeof session.payment_intent === "string" ? session.payment_intent : undefined,
      status: paid ? "COMPLETED" : "PENDING",
      provider: "stripe",
      message: paid ? "Stripe Checkout payment completed" : "Stripe Checkout payment pending",
    };
  }
}

export const paymentProvider = new PaymentProvider();
