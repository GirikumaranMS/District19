import { NextResponse } from "next/server";
import {
  getPayuConfig,
  isPayuConfigured,
  parsePayuCallbackPayload,
  verifyPayuPaymentWithApi,
  verifyPayuResponseHash,
} from "@/lib/payu/client";
import {
  finalizePayuOrderPayment,
  recordPayuDisputeEvent,
  recordPayuPaymentAttemptFailure,
  recordPayuRefundEvent,
} from "@/lib/orders/fulfill-online-order";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!isPayuConfigured()) {
      console.error("[payments/payu/webhook] PayU credentials missing on server.");
      return NextResponse.json(
        { message: "Payment gateway webhook unavailable." },
        { status: 503 }
      );
    }

    const config = getPayuConfig()!;
    const payload = await parsePayuCallbackPayload(req);
    const rawSerialized = JSON.stringify(payload);

    // Optional key check when sent by PayU (prevents cross-merchant spoofing)
    if (payload.key && payload.key.trim() !== config.merchantKey) {
      return NextResponse.json({ message: "Invalid merchant key." }, { status: 400 });
    }

    // 1. PayU Payments -> Dispute / Chargeback Webhook
    const isDisputeEvent =
      (payload.event || "").trim().toLowerCase() === "dispute" || Boolean(payload.cb_id);
    if (isDisputeEvent) {
      const cbId = (payload.cb_id || "").trim();
      const mihpayid = (payload.txn_id || payload.mihpayid || "").trim();
      const cbStatus = (payload.cb_status || "OPEN").trim();
      const cbAmountNum = Number(payload.cb_amount);

      if (!cbId || !mihpayid) {
        return NextResponse.json(
          { message: "Missing cb_id or txn_id on dispute webhook." },
          { status: 400 }
        );
      }

      if (payload.hash && !verifyPayuResponseHash(payload, config)) {
        return NextResponse.json({ message: "Invalid PayU webhook signature." }, { status: 400 });
      }

      const disputeResult = await recordPayuDisputeEvent({
        mihpayid,
        cbId,
        cbStatus,
        cbAmount: Number.isFinite(cbAmountNum) ? cbAmountNum : undefined,
        cbType: (payload.cb_type || "").trim() || undefined,
        reasonCode: (payload.reason_code || "").trim() || undefined,
        dueDate: (payload.due_date || "").trim() || undefined,
        rawPayload: rawSerialized,
      });

      return NextResponse.json(
        {
          received: disputeResult.ok,
          event: "dispute",
          orderNumber: disputeResult.orderNumber,
          duplicate: Boolean(disputeResult.duplicate),
          message: disputeResult.message,
        },
        { status: disputeResult.statusCode }
      );
    }

    // 2. PayU Payments -> Refund Webhook
    const isRefundEvent =
      (payload.action || "").trim().toLowerCase() === "refund" ||
      (payload.event || "").trim().toLowerCase() === "refund" ||
      Boolean(payload.request_id && (payload.amt || payload.amount));
    if (isRefundEvent) {
      const txnid = (payload.merchantTxnId || payload.txnid || "").trim();
      const mihpayid = (payload.mihpayid || "").trim();
      const requestId = (payload.request_id || "").trim() || undefined;
      const refundStatus = (payload.status || "").trim().toLowerCase();
      const refundAmtNum = Number(payload.amt ?? payload.amount ?? 0);

      if (!refundStatus || (!txnid && !mihpayid)) {
        return NextResponse.json(
          { message: "Invalid PayU refund webhook payload." },
          { status: 400 }
        );
      }

      if (payload.hash && !verifyPayuResponseHash(payload, config)) {
        return NextResponse.json({ message: "Invalid PayU webhook signature." }, { status: 400 });
      }

      const refundResult = await recordPayuRefundEvent({
        txnid: txnid || undefined,
        mihpayid: mihpayid || undefined,
        orderNumber: (payload.udf1 || "").trim() || undefined,
        requestId,
        refundAmountInr: Number.isFinite(refundAmtNum) ? refundAmtNum : 0,
        refundStatus,
        bankRefNum: (payload.bank_ref_num || payload.bank_arn || "").trim() || undefined,
        refundMode: (payload.refund_mode || "").trim() || undefined,
        remark: (payload.remark || "").trim() || undefined,
        rawPayload: rawSerialized,
      });

      return NextResponse.json(
        {
          received: refundResult.ok,
          event: "refund",
          orderNumber: refundResult.orderNumber,
          duplicate: Boolean(refundResult.duplicate),
          message: refundResult.message,
        },
        { status: refundResult.statusCode }
      );
    }

    // 3. PayU Payments -> Successful / Failed Payment Webhook
    const txnid = (payload.txnid || "").trim();
    const orderNumber = (payload.udf1 || "").trim();
    const status = (payload.status || "").trim().toLowerCase();
    const mihpayid = (payload.mihpayid || "").trim() || null;
    const mode = (payload.mode || payload.udf2 || "").trim() || null;

    if (!txnid || !verifyPayuResponseHash(payload, config)) {
      return NextResponse.json(
        { message: "Invalid PayU webhook signature." },
        { status: 400 }
      );
    }

    if (status === "success") {
      const callbackAmt = Number(payload.amount);
      const apiVerification = await verifyPayuPaymentWithApi(
        txnid,
        Number.isFinite(callbackAmt) ? callbackAmt : undefined
      );

      if (!apiVerification.verified) {
        return NextResponse.json(
          { message: apiVerification.errorMessage || "PayU transaction could not be verified." },
          { status: 400 }
        );
      }

      const verifiedAmt = Number(apiVerification.amt ?? payload.amount);
      const eventKey = `payu_wh_${txnid}_${apiVerification.mihpayid || mihpayid || "paid"}`;

      const result = await finalizePayuOrderPayment({
        txnid,
        orderNumber: orderNumber || undefined,
        mihpayid: apiVerification.mihpayid || mihpayid,
        paidAmountInr: Number.isFinite(verifiedAmt) ? verifiedAmt : undefined,
        mode: apiVerification.mode || mode,
        source: "webhook",
        eventId: eventKey,
        rawPayload: rawSerialized,
      });

      if (!result.ok) {
        return NextResponse.json(
          { message: result.message || "Could not finalize order." },
          { status: result.statusCode }
        );
      }

      return NextResponse.json({
        received: true,
        event: "successful",
        orderNumber: result.orderNumber,
        duplicate: Boolean(result.duplicate || result.alreadyCompleted),
      });
    }

    const reason = payload.error_Message || payload.field9 || `PayU webhook status: ${status}`;
    await recordPayuPaymentAttemptFailure({
      txnid,
      orderNumber: orderNumber || undefined,
      reason,
      status: status.includes("cancel") ? "CANCELLED" : "FAILED",
      rawPayload: rawSerialized,
    }).catch(() => {});

    return NextResponse.json({ received: true, event: "failed", status: "recorded_failure" });
  } catch (err) {
    console.error("[payments/payu/webhook] Unexpected error:", err);
    return NextResponse.json({ message: "Webhook processing error." }, { status: 500 });
  }
}
