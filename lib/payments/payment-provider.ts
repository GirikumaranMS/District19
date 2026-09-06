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
    this.providerName = process.env.PAYMENT_PROVIDER || "mock";
  }

  async createPaymentOrder(params: CreatePaymentIntentParams) {
    if (this.providerName === "razorpay") {
      // In real mode with razorpay SDK
      return {
        provider: "razorpay",
        keyId: process.env.RAZORPAY_KEY_ID || "rzp_test_mock",
        amount: Math.round(params.amount * 100), // in paise
        currency: params.currency || "INR",
        orderId: `rzp_order_${params.orderNumber}`,
      };
    }

    if (this.providerName === "stripe") {
      return {
        provider: "stripe",
        clientSecret: `pi_mock_secret_${params.orderNumber}`,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "pk_test_mock",
      };
    }

    // Default Mock / Simulator Provider for seamless checkout testing
    return {
      provider: "mock",
      mockGatewayUrl: `/api/payments/mock-process?orderId=${params.orderId}`,
      orderId: params.orderId,
      amount: params.amount,
      currency: params.currency || "INR",
    };
  }

  async verifyPayment(params: PaymentVerificationParams): Promise<PaymentResult> {
    // Verified simulated transaction
    return {
      success: true,
      transactionId: params.paymentId || `txn_${Date.now()}`,
      status: "COMPLETED",
      provider: this.providerName,
      message: "Payment processed and confirmed successfully",
    };
  }
}

export const paymentProvider = new PaymentProvider();
