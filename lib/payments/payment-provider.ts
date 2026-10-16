import { razorpayClient } from "./razorpay";

export interface CreatePaymentIntentParams {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency?: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
}

export interface PaymentVerificationParams {
  orderId: string;
  orderNumber?: string;
  paymentId: string;
  signature?: string;
}

export interface PaymentResult {
  success: boolean;
  transactionId: string;
  status: "COMPLETED" | "PENDING" | "FAILED";
  provider: string;
  message?: string;
}

export class PaymentProvider {
  private providerName: string;

  constructor() {
    this.providerName = (process.env.PAYMENT_PROVIDER || "razorpay").toLowerCase();
  }

  async createPaymentOrder(params: CreatePaymentIntentParams) {
    if (this.providerName === "razorpay" || this.providerName === "mock") {
      const razorpayOrder = await razorpayClient.createOrder({
        amount: params.amount,
        currency: params.currency || "INR",
        receipt: params.orderNumber,
        notes: {
          customerName: params.customerName,
          customerEmail: params.customerEmail,
          customerPhone: params.customerPhone || "",
        },
      });

      return {
        provider: "razorpay",
        keyId: razorpayOrder.keyId,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        isMock: razorpayOrder.isMock,
      };
    }

    // Default Mock Provider
    return {
      provider: "mock",
      mockGatewayUrl: `/order-confirmation/${params.orderNumber}`,
      orderId: params.orderId,
      amount: params.amount,
      currency: params.currency || "INR",
      isMock: true,
    };
  }

  async verifyPayment(params: PaymentVerificationParams): Promise<PaymentResult> {
    const verified = razorpayClient.verifyPaymentSignature({
      razorpayOrderId: params.orderId,
      razorpayPaymentId: params.paymentId,
      razorpaySignature: params.signature || "",
    });

    return {
      success: verified,
      transactionId: params.paymentId || `txn_${Date.now()}`,
      status: verified ? "COMPLETED" : "FAILED",
      provider: this.providerName,
      message: verified
        ? "Payment verified and completed successfully"
        : "Payment verification signature mismatch",
    };
  }
}

export const paymentProvider = new PaymentProvider();
