import { NextResponse } from "next/server";
import {
  isPayuConfigured,
  parsePayuCallbackPayload,
  verifyPayuPaymentWithApi,
  verifyPayuResponseHash,
} from "@/lib/payu/client";
import {
  finalizePayuOrderPayment,
  recordPayuPaymentAttemptFailure,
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

    const payload = await parsePayuCallbackPayload(req);
    const txnid = (payload.txnid || "").trim();
    const orderNumber = (payload.udf1 || "").trim();
    const status = (payload.status || "").trim().toLowerCase();
    const mihpayid = (payload.mihpayid || "").trim() || null;
    const mode = (payload.mode || payload.udf2 || "").trim() || null;

    if (!txnid || !verifyPayuResponseHash(payload)) {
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
        rawPayload: JSON.stringify(payload),
      });

      if (!result.ok) {
        return NextResponse.json(
          { message: result.message || "Could not finalize order." },
          { status: result.statusCode }
        );
      }

      return NextResponse.json({
        received: true,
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
      rawPayload: JSON.stringify(payload),
    }).catch(() => {});

    return NextResponse.json({ received: true, status: "recorded_failure" });
  } catch (err) {
    console.error("[payments/payu/webhook] Unexpected error:", err);
    return NextResponse.json({ message: "Webhook processing error." }, { status: 500 });
  }
}
