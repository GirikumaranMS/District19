import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay/client";
import {
  finalizeRazorpayOrderPayment,
  recordRazorpayPaymentAttemptFailure,
} from "@/lib/orders/fulfill-online-order";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  const signature = req.headers.get("x-razorpay-signature")?.trim();

  if (!webhookSecret || !signature) {
    if (!webhookSecret) {
      console.error("[webhooks/razorpay] RAZORPAY_WEBHOOK_SECRET is not configured on the server.");
    }
    return NextResponse.json({ message: "Webhook signature verification failed." }, { status: 400 });
  }

  const rawBody = await req.text();
  if (!verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ message: "Invalid Razorpay webhook signature." }, { status: 400 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ message: "Invalid webhook payload." }, { status: 400 });
  }

  const eventType = String(event?.event || "");
  const headerEventId = req.headers.get("x-razorpay-event-id")?.trim();
  const paymentEntity = event?.payload?.payment?.entity;
  const orderEntity = event?.payload?.order?.entity;

  const razorpayPaymentId: string | undefined = paymentEntity?.id;
  const razorpayOrderId: string | undefined = paymentEntity?.order_id || orderEntity?.id;
  const notes = paymentEntity?.notes || orderEntity?.notes || {};
  const orderId: string | undefined = typeof notes?.orderId === "string" ? notes.orderId : undefined;
  const orderNumber: string | undefined =
    typeof notes?.orderNumber === "string"
      ? notes.orderNumber
      : typeof orderEntity?.receipt === "string"
        ? orderEntity.receipt
        : undefined;

  if (eventType === "payment.captured" || eventType === "order.paid") {
    if (!razorpayOrderId || !razorpayPaymentId) {
      return NextResponse.json({ received: true, ignored: "Missing Razorpay payment or order id" });
    }

    const result = await finalizeRazorpayOrderPayment({
      orderId,
      orderNumber,
      razorpayOrderId,
      razorpayPaymentId,
      paidAmountPaise:
        typeof paymentEntity?.amount === "number"
          ? paymentEntity.amount
          : typeof orderEntity?.amount_paid === "number"
            ? orderEntity.amount_paid
            : undefined,
      currency: paymentEntity?.currency || orderEntity?.currency || "INR",
      method: paymentEntity?.method || notes?.selectedMethod || null,
      source: "webhook",
      eventId: headerEventId || `rzp_pay_${razorpayPaymentId}`,
      rawPayload: rawBody,
    });

    if (!result.ok) {
      return NextResponse.json({ message: result.message || "Fulfillment failed" }, { status: result.statusCode });
    }

    return NextResponse.json({
      received: true,
      orderNumber: result.orderNumber,
      duplicate: Boolean(result.duplicate || result.alreadyCompleted),
    });
  }

  if (eventType === "payment.failed") {
    const desc = paymentEntity?.error_description || paymentEntity?.error_reason || "Payment failed";
    await recordRazorpayPaymentAttemptFailure({
      orderId,
      orderNumber,
      razorpayOrderId,
      reason: String(desc).slice(0, 240),
      status: "FAILED",
      rawPayload: rawBody,
    }).catch(() => {});

    return NextResponse.json({ received: true, status: "failed" });
  }

  return NextResponse.json({ received: true, ignored: eventType });
}
