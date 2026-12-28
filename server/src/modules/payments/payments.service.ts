import { createHash } from "node:crypto";
import { env } from "../../config/env.js";
import {
  type RazorpayGateway,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../../integrations/razorpay/razorpay.client.js";
import { AppError } from "../../utils/api-response.js";
import type { OrderActor } from "../orders/orders.service.js";
import type { OrderRepository } from "../orders/orders.repository.js";
import { roundInr } from "../orders/pricing.js";
import type { PaymentRepository } from "./payments.repository.js";

export class PaymentService {
  constructor(
    private readonly paymentRepo: PaymentRepository,
    private readonly orderRepo: OrderRepository,
    private readonly gateway: RazorpayGateway,
    private readonly secrets: {
      keySecret?: string;
      webhookSecret?: string;
    } = {}
  ) {}

  async createRazorpayOrder(orderId: string, actor: OrderActor) {
    const order = await this.orderRepo.findOrderById(orderId);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    const isStaff = actor.role === "admin" || actor.role === "order_staff";
    if (order.userId !== actor.id && !isStaff) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to pay for this order.");
    }
    if (order.paymentStatus === "PAID") {
      throw new AppError(409, "ALREADY_PAID", "Order payment has already been captured.");
    }
    if (order.status === "CANCELLED") {
      throw new AppError(409, "ORDER_CANCELLED", "Cannot pay for a cancelled order.");
    }

    const amountPaise = Math.round(order.totalInr * 100);
    if (amountPaise <= 0) {
      throw new AppError(400, "INVALID_AMOUNT", "Order payable total must exceed ₹0.");
    }

    const rzpOrder = await this.gateway.createOrder({
      amountPaise,
      currency: "INR",
      receipt: order.orderNumber,
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
      },
    });

    await this.paymentRepo.createPaymentAttempt({
      orderId: order.id,
      razorpayOrderId: rzpOrder.id,
      amountInr: order.totalInr,
      rawPayload: rzpOrder as unknown as Record<string, unknown>,
    });

    return {
      keyId: this.gateway.getPublicKeyId(),
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      amountInr: order.totalInr,
      currency: "INR",
    };
  }

  async verifyPayment(
    actor: OrderActor,
    input: {
      orderId: string;
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }
  ) {
    const order = await this.orderRepo.findOrderById(input.orderId);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    const isStaff = actor.role === "admin" || actor.role === "order_staff";
    if (order.userId !== actor.id && !isStaff) {
      throw new AppError(403, "FORBIDDEN", "Forbidden.");
    }

    const payment = await this.paymentRepo.findByRazorpayOrderId(input.razorpayOrderId);
    if (!payment || payment.orderId !== order.id) {
      throw new AppError(400, "PAYMENT_ORDER_MISMATCH", "Razorpay order does not match this District19 order.");
    }

    const secret = this.secrets.keySecret ?? env.RAZORPAY_KEY_SECRET;
    const valid = verifyCheckoutSignature(
      input.razorpayOrderId,
      input.razorpayPaymentId,
      input.razorpaySignature,
      secret
    );
    if (!valid) {
      await this.paymentRepo.markPaymentFailed(order.id, {
        reason: "Signature verification failed",
        razorpayPaymentId: input.razorpayPaymentId,
      });
      throw new AppError(400, "INVALID_PAYMENT_SIGNATURE", "Payment signature verification failed.");
    }

    const confirmation = await this.paymentRepo.confirmOrderPaidAtomic({
      orderId: order.id,
      razorpayPaymentId: input.razorpayPaymentId,
      razorpaySignature: input.razorpaySignature,
    });

    return {
      verified: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      alreadyProcessed: confirmation.alreadyProcessed,
      productionJobsCreated: confirmation.jobsCreated,
    };
  }

  async handleWebhook(params: {
    rawBody: Buffer | undefined;
    signature: string | undefined;
    eventIdHeader: string | undefined;
    body: Record<string, unknown>;
  }) {
    if (!params.rawBody || params.rawBody.length === 0) {
      throw new AppError(400, "EMPTY_WEBHOOK_BODY", "Webhook raw payload is missing.");
    }

    const webhookSecret = this.secrets.webhookSecret ?? env.RAZORPAY_WEBHOOK_SECRET;
    const signatureValid = verifyWebhookSignature(
      params.rawBody,
      params.signature,
      webhookSecret
    );
    if (!signatureValid) {
      throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Razorpay webhook signature is invalid.");
    }

    const eventType = String(params.body.event ?? "");
    const payloadObj = params.body.payload as Record<string, unknown> | undefined;
    const paymentEntity = (payloadObj?.payment as Record<string, unknown> | undefined)?.entity as
      | Record<string, unknown>
      | undefined;

    const razorpayOrderId = paymentEntity?.order_id ? String(paymentEntity.order_id) : null;
    const razorpayPaymentId = paymentEntity?.id ? String(paymentEntity.id) : null;
    const eventId =
      params.eventIdHeader ||
      createHash("sha256").update(params.rawBody).digest("hex");

    if (!razorpayOrderId) {
      return { ignored: true, reason: "Missing order_id in webhook payload" };
    }

    const payment = await this.paymentRepo.findByRazorpayOrderId(razorpayOrderId);
    if (!payment) {
      return { ignored: true, reason: `Unknown Razorpay order ${razorpayOrderId}` };
    }

    if (eventType === "payment.captured" && razorpayPaymentId) {
      const result = await this.paymentRepo.confirmOrderPaidAtomic({
        orderId: payment.orderId,
        razorpayPaymentId,
        eventId,
      });
      return {
        processed: true,
        event: eventType,
        orderId: payment.orderId,
        alreadyProcessed: result.alreadyProcessed,
        jobsCreated: result.jobsCreated,
      };
    }

    if (eventType === "payment.failed") {
      await this.paymentRepo.markPaymentFailed(payment.orderId, params.body);
      return {
        processed: true,
        event: eventType,
        orderId: payment.orderId,
      };
    }

    return { ignored: true, event: eventType };
  }

  async refundOrder(
    orderId: string,
    actor: OrderActor,
    input: { amountInr?: number; reason: string }
  ) {
    if (actor.role !== "admin" && actor.role !== "order_staff") {
      throw new AppError(403, "FORBIDDEN", "Only admin or order staff can issue refunds.");
    }

    const payment = await this.paymentRepo.findByOrderId(orderId);
    if (!payment || payment.status !== "CAPTURED" || !payment.razorpayPaymentId) {
      throw new AppError(400, "REFUND_NOT_ELIGIBLE", "Order has no captured payment to refund.");
    }

    const refundAmountInr = roundInr(input.amountInr ?? payment.amountInr);
    if (refundAmountInr <= 0 || refundAmountInr > payment.amountInr) {
      throw new AppError(400, "INVALID_REFUND_AMOUNT", "Refund amount exceeds captured payment.");
    }

    const refundRes = await this.gateway.refundPayment({
      razorpayPaymentId: payment.razorpayPaymentId,
      amountPaise: Math.round(refundAmountInr * 100),
      notes: { reason: input.reason, orderId },
    });

    const updated = await this.paymentRepo.markRefundProcessed({
      paymentId: payment.id,
      orderId,
      refundId: refundRes.id,
      refundAmountInr,
      actorId: actor.id,
      reason: input.reason,
    });

    return updated;
  }
}
