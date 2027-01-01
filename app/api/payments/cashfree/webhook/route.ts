import { NextResponse } from "next/server";
import {
  fetchCashfreeOrder,
  getCashfreeConfig,
  isCashfreeConfigured,
  verifyCashfreeWebhookSignature,
} from "@/lib/cashfree/client";
import {
  finalizeCashfreeOrderPayment,
  recordCashfreeDisputeEvent,
  recordCashfreePaymentAttemptFailure,
  recordCashfreeRefundEvent,
} from "@/lib/orders/fulfill-online-order";
import { recordTechLog } from "@/lib/tech/logs";
import { getClientIp } from "@/lib/auth/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, service: "cashfree-webhook" }, { status: 200 });
}

export async function HEAD() {
  return new NextResponse(null, { status: 200 });
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-webhook-signature");
    const timestamp = req.headers.get("x-webhook-timestamp");

    // Allow Cashfree Dashboard "Test" connectivity pings (empty POST or explicit test ping)
    if (!signature && !timestamp) {
      if (!rawBody.trim()) {
        return NextResponse.json({ ok: true, ping: true }, { status: 200 });
      }
      try {
        const probe = JSON.parse(rawBody);
        const probeType = String(probe?.type || "").trim().toUpperCase();
        if (
          (probeType === "WEBHOOK_TEST" || probeType === "TEST_WEBHOOK" || probe?.test === true) &&
          !probe?.data?.order &&
          !probe?.data?.payment &&
          !probe?.data?.refund
        ) {
          return NextResponse.json({ ok: true, ping: true }, { status: 200 });
        }
      } catch {
        /* fall through to strict signature check */
      }
    }

    if (!isCashfreeConfigured()) {
      console.error("[payments/cashfree/webhook] Cashfree credentials missing on server.");
      return NextResponse.json(
        { message: "Payment gateway webhook unavailable." },
        { status: 503 }
      );
    }

    const config = getCashfreeConfig()!;

    if (
      !verifyCashfreeWebhookSignature({
        rawBody,
        timestamp,
        signature,
        secret: config.webhookSecret,
      })
    ) {
      await recordTechLog({
        level: "SECURITY",
        category: "webhook",
        message: "Cashfree webhook rejected due to invalid HMAC signature",
        ip: getClientIp(req),
        metadata: { hasTimestamp: Boolean(timestamp), hasSignature: Boolean(signature) },
      });
      return NextResponse.json(
        { message: "Invalid Cashfree webhook signature." },
        { status: 401 }
      );
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ message: "Invalid JSON webhook payload." }, { status: 400 });
    }

    const eventType = String(payload?.type || "").trim().toUpperCase();
    const data = payload?.data || {};

    // 0. Acknowledge signed Cashfree Dashboard test pings cleanly with 200 OK
    if (
      (eventType === "WEBHOOK_TEST" ||
        eventType === "TEST_WEBHOOK" ||
        eventType === "TEST" ||
        Boolean(data?.test_object)) &&
      !data?.order?.order_id
    ) {
      return NextResponse.json({ received: true, test: true }, { status: 200 });
    }

    // 1. Refund Webhook
    if (eventType === "REFUND_STATUS_WEBHOOK" || data?.refund) {
      const refund = data.refund || {};
      const orderNumber = String(refund.order_id || data?.order?.order_id || "").trim();
      const cfPaymentId =
        refund.cf_payment_id !== undefined ? String(refund.cf_payment_id) : undefined;
      const refundId = refund.refund_id ? String(refund.refund_id) : undefined;
      const refundStatus = String(refund.refund_status || "").trim();
      const refundAmount = Number(refund.refund_amount ?? 0);

      if (!orderNumber && !cfPaymentId) {
        return NextResponse.json(
          { message: "Missing order or payment ID on refund webhook." },
          { status: 400 }
        );
      }

      const refundRes = await recordCashfreeRefundEvent({
        orderNumber: orderNumber || undefined,
        cfPaymentId,
        refundId,
        refundAmountInr: Number.isFinite(refundAmount) ? refundAmount : 0,
        refundStatus: refundStatus || "SUCCESS",
        refundArn: refund.refund_arn ? String(refund.refund_arn) : undefined,
        refundNote: refund.refund_note ? String(refund.refund_note) : undefined,
        rawPayload: rawBody,
      });

      return NextResponse.json(
        {
          received: refundRes.ok,
          event: "refund",
          orderNumber: refundRes.orderNumber,
          duplicate: Boolean(refundRes.duplicate),
          message: refundRes.message,
        },
        { status: refundRes.statusCode }
      );
    }

    // 2. Dispute Webhook
    if (eventType.includes("DISPUTE") || data?.dispute) {
      const dispute = data.dispute || {};
      const orderNumber = String(data?.order?.order_id || dispute.order_id || "").trim();
      const cfPaymentId =
        data?.payment?.cf_payment_id !== undefined
          ? String(data.payment.cf_payment_id)
          : dispute.cf_payment_id !== undefined
            ? String(dispute.cf_payment_id)
            : undefined;
      const disputeId = String(dispute.dispute_id || dispute.id || "").trim();
      const disputeStatus = String(dispute.dispute_status || "OPEN").trim();
      const disputeAmount = Number(dispute.dispute_amount);

      if (!disputeId || (!orderNumber && !cfPaymentId)) {
        return NextResponse.json(
          { message: "Invalid dispute webhook payload." },
          { status: 400 }
        );
      }

      const disputeRes = await recordCashfreeDisputeEvent({
        orderNumber: orderNumber || undefined,
        cfPaymentId,
        disputeId,
        disputeStatus,
        disputeAmount: Number.isFinite(disputeAmount) ? disputeAmount : undefined,
        reasonDescription: dispute.reason_description ? String(dispute.reason_description) : undefined,
        rawPayload: rawBody,
      });

      return NextResponse.json(
        {
          received: disputeRes.ok,
          event: "dispute",
          orderNumber: disputeRes.orderNumber,
          duplicate: Boolean(disputeRes.duplicate),
          message: disputeRes.message,
        },
        { status: disputeRes.statusCode }
      );
    }

    // 3. Payment Success / Failed / User Dropped Webhook
    const orderObj = data.order || {};
    const paymentObj = data.payment || {};
    const orderNumber = String(orderObj.order_id || "").trim();
    const cfPaymentId =
      paymentObj.cf_payment_id !== undefined ? String(paymentObj.cf_payment_id) : null;
    const paymentStatus = String(paymentObj.payment_status || "").trim().toUpperCase();

    if (!orderNumber) {
      return NextResponse.json({ message: "Missing order_id in webhook payload." }, { status: 400 });
    }

    if (eventType === "PAYMENT_SUCCESS_WEBHOOK" || paymentStatus === "SUCCESS") {
      // Confirm with Cashfree Get Order API as authoritative source
      const cfOrder = await fetchCashfreeOrder(orderNumber);
      if (cfOrder && String(cfOrder.order_status || "").toUpperCase() !== "PAID") {
        return NextResponse.json(
          { message: "Cashfree order is not in PAID state yet." },
          { status: 400 }
        );
      }

      const paidAmt = Number(cfOrder?.order_amount ?? paymentObj.payment_amount ?? orderObj.order_amount);
      const result = await finalizeCashfreeOrderPayment({
        orderNumber,
        cfOrderId: cfOrder?.cf_order_id ? String(cfOrder.cf_order_id) : null,
        cfPaymentId,
        paidAmountInr: Number.isFinite(paidAmt) ? paidAmt : undefined,
        currency: paymentObj.payment_currency || orderObj.order_currency || "INR",
        paymentGroup: paymentObj.payment_group ? String(paymentObj.payment_group) : null,
        source: "webhook",
        eventId: `cf_wh_${orderNumber}_${cfPaymentId || "success"}`,
        rawPayload: rawBody,
      });

      if (!result.ok) {
        return NextResponse.json(
          { message: result.message || "Could not finalize order." },
          { status: result.statusCode }
        );
      }

      return NextResponse.json({
        received: true,
        event: "payment_success",
        orderNumber: result.orderNumber,
        duplicate: Boolean(result.duplicate || result.alreadyCompleted),
      });
    }

    const isDropped =
      eventType === "PAYMENT_USER_DROPPED_WEBHOOK" || paymentStatus === "USER_DROPPED";
    const reason =
      data?.error_details?.error_description ||
      paymentObj.payment_message ||
      `Cashfree webhook event: ${eventType || paymentStatus || "FAILED"}`;

    await recordCashfreePaymentAttemptFailure({
      orderNumber,
      reason: String(reason),
      status: isDropped ? "CANCELLED" : "FAILED",
      rawPayload: rawBody,
    }).catch(() => {});

    return NextResponse.json({
      received: true,
      event: isDropped ? "payment_dropped" : "payment_failed",
    });
  } catch (err) {
    console.error("[payments/cashfree/webhook] Unexpected error:", err);
    await recordTechLog({
      level: "ERROR",
      category: "webhook",
      message: "Cashfree webhook handler threw unexpected exception",
      ip: getClientIp(req),
      metadata: { error: err instanceof Error ? err.message : "unknown" },
    });
    return NextResponse.json({ message: "Webhook processing error." }, { status: 500 });
  }
}
