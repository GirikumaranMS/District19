import { NextResponse } from "next/server";
import {
  getRequestOrigin,
  isPayuConfigured,
  parsePayuCallbackPayload,
  verifyPayuResponseHash,
} from "@/lib/payu/client";
import { recordPayuPaymentAttemptFailure } from "@/lib/orders/fulfill-online-order";

export const dynamic = "force-dynamic";

function redirectSeeOther(origin: string, path: string) {
  return NextResponse.redirect(new URL(path, origin), { status: 303 });
}

export async function GET(req: Request) {
  const origin = getRequestOrigin(req);
  return redirectSeeOther(origin, "/checkout?payment_status=cancelled");
}

export async function POST(req: Request) {
  const origin = getRequestOrigin(req);

  try {
    const payload = await parsePayuCallbackPayload(req);
    const txnid = (payload.txnid || "").trim();
    const orderNumber = (payload.udf1 || "").trim();
    const rawStatus = (payload.status || "").trim().toLowerCase();
    const reason =
      payload.error_Message ||
      payload.field9 ||
      (rawStatus === "usercancelled" || rawStatus === "cancel"
        ? "Payment cancelled by customer"
        : "Payment declined or failed at PayU");

    const hashOk = !isPayuConfigured() || !payload.hash || verifyPayuResponseHash(payload);
    const isCancelled =
      rawStatus === "cancel" ||
      rawStatus === "cancelled" ||
      rawStatus === "usercancelled" ||
      reason.toLowerCase().includes("cancel");

    if (txnid || orderNumber) {
      await recordPayuPaymentAttemptFailure({
        txnid: txnid || undefined,
        orderNumber: orderNumber || undefined,
        reason: hashOk ? reason : `${reason} (unverified payload)`,
        status: isCancelled ? "CANCELLED" : "FAILED",
        rawPayload: JSON.stringify(payload),
      }).catch(() => {});
    }

    // Preserve the cart completely and return customer to checkout
    return redirectSeeOther(
      origin,
      isCancelled ? "/checkout?payment_status=cancelled" : "/checkout?payment_status=failed"
    );
  } catch (error) {
    console.error("[payments/payu/failure] Unexpected error:", error);
    return redirectSeeOther(origin, "/checkout?payment_status=failed");
  }
}
