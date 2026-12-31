import { NextResponse } from "next/server";
import {
  getRequestOrigin,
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

function redirectSeeOther(origin: string, path: string) {
  return NextResponse.redirect(new URL(path, origin), { status: 303 });
}

export async function GET(req: Request) {
  const origin = getRequestOrigin(req);
  return redirectSeeOther(origin, "/checkout");
}

export async function POST(req: Request) {
  const origin = getRequestOrigin(req);

  try {
    if (!isPayuConfigured()) {
      console.error("[payments/payu/success] PayU credentials missing on server.");
      return redirectSeeOther(origin, "/checkout?payment_status=failed");
    }

    const payload = await parsePayuCallbackPayload(req);
    const txnid = (payload.txnid || "").trim();
    const orderNumber = (payload.udf1 || "").trim();
    const status = (payload.status || "").trim().toLowerCase();
    const amountNum = Number(payload.amount);
    const mihpayid = (payload.mihpayid || "").trim() || null;
    const mode = (payload.mode || payload.udf2 || "").trim() || null;

    if (!txnid || !verifyPayuResponseHash(payload)) {
      console.error("[payments/payu/success] Invalid or missing PayU reverse hash", {
        txnid,
        orderNumber,
      });
      await recordPayuPaymentAttemptFailure({
        txnid: txnid || undefined,
        orderNumber: orderNumber || undefined,
        reason: "Reverse hash mismatch on success callback",
        status: "FAILED",
      }).catch(() => {});
      return redirectSeeOther(origin, "/checkout?payment_status=failed");
    }

    if (status !== "success") {
      await recordPayuPaymentAttemptFailure({
        txnid,
        orderNumber: orderNumber || undefined,
        reason: payload.error_Message || payload.field9 || `PayU status: ${status || "failed"}`,
        status: "FAILED",
        rawPayload: JSON.stringify(payload),
      }).catch(() => {});
      return redirectSeeOther(origin, "/checkout?payment_status=failed");
    }

    // Confirm transaction status & exact amount directly with PayU verify_payment API
    const apiVerification = await verifyPayuPaymentWithApi(
      txnid,
      Number.isFinite(amountNum) ? amountNum : undefined
    );
    if (!apiVerification.verified) {
      console.error("[payments/payu/success] verify_payment check failed:", {
        txnid,
        error: apiVerification.errorMessage,
      });
      await recordPayuPaymentAttemptFailure({
        txnid,
        orderNumber: orderNumber || undefined,
        reason: apiVerification.errorMessage || "PayU server verification did not confirm success",
        status: "FAILED",
        rawPayload: JSON.stringify(payload),
      }).catch(() => {});
      return redirectSeeOther(origin, "/checkout?payment_status=failed");
    }

    const verifiedAmt = Number(apiVerification.amt ?? payload.amount);
    const result = await finalizePayuOrderPayment({
      txnid,
      orderNumber: orderNumber || undefined,
      mihpayid: apiVerification.mihpayid || mihpayid,
      paidAmountInr: Number.isFinite(verifiedAmt) ? verifiedAmt : undefined,
      mode: apiVerification.mode || mode,
      source: "success",
      eventId: `payu_surl_${txnid}`,
      rawPayload: JSON.stringify(payload),
    });

    if (!result.ok || !result.orderNumber) {
      return redirectSeeOther(origin, "/checkout?payment_status=failed");
    }

    return redirectSeeOther(
      origin,
      `/order-confirmation/${encodeURIComponent(result.orderNumber)}?paid=1`
    );
  } catch (error) {
    console.error("[payments/payu/success] Unexpected error:", error);
    return redirectSeeOther(origin, "/checkout?payment_status=failed");
  }
}
