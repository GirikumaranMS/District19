import {
  fetchCashfreeOrder,
  fetchCashfreeOrderPayments,
  isCashfreeConfigured,
} from "@/lib/cashfree/client";
import {
  finalizeCashfreeOrderPayment,
  recordCashfreePaymentAttemptFailure,
} from "@/lib/orders/fulfill-online-order";

export interface VerifyCashfreeOrderResult {
  ok: boolean;
  paid: boolean;
  cancelled?: boolean;
  orderNumber: string;
  statusCode: number;
  message?: string;
}

export async function verifyAndFinalizeCashfreeOrder(
  orderNumber: string,
  source: "return" | "verify"
): Promise<VerifyCashfreeOrderResult> {
  const cleanOrderId = orderNumber.trim();
  if (!cleanOrderId) {
    return {
      ok: false,
      paid: false,
      orderNumber: "",
      statusCode: 400,
      message: "Missing order reference.",
    };
  }

  if (!isCashfreeConfigured()) {
    return {
      ok: false,
      paid: false,
      orderNumber: cleanOrderId,
      statusCode: 503,
      message: "Payment verification is temporarily unavailable.",
    };
  }

  const [cfOrder, attempts] = await Promise.all([
    fetchCashfreeOrder(cleanOrderId),
    fetchCashfreeOrderPayments(cleanOrderId),
  ]);

  if (!cfOrder) {
    return {
      ok: false,
      paid: false,
      orderNumber: cleanOrderId,
      statusCode: 502,
      message: "Could not reach Cashfree to confirm your payment.",
    };
  }

  const cfStatus = String(cfOrder.order_status || "").trim().toUpperCase();
  const successAttempt = attempts.find(
    (p) => String(p.payment_status || "").trim().toUpperCase() === "SUCCESS"
  );

  if (cfStatus === "PAID" || Boolean(successAttempt)) {
    const cfOrderId = cfOrder.cf_order_id !== undefined ? String(cfOrder.cf_order_id) : null;
    const cfPaymentId =
      successAttempt?.cf_payment_id !== undefined ? String(successAttempt.cf_payment_id) : null;
    const paidAmount = Number(successAttempt?.payment_amount ?? cfOrder.order_amount);

    const finalized = await finalizeCashfreeOrderPayment({
      orderNumber: cleanOrderId,
      cfOrderId,
      cfPaymentId,
      paidAmountInr: Number.isFinite(paidAmount) ? paidAmount : undefined,
      currency: successAttempt?.payment_currency || cfOrder.order_currency || "INR",
      paymentGroup: successAttempt?.payment_group || null,
      source,
      eventId: cfPaymentId ? `cf_${source}_${cfPaymentId}` : `cf_${source}_${cleanOrderId}`,
      rawPayload: JSON.stringify({ cfOrder, successAttempt }),
    });

    if (!finalized.ok) {
      return {
        ok: false,
        paid: false,
        orderNumber: cleanOrderId,
        statusCode: finalized.statusCode,
        message: finalized.message || "Payment verification failed.",
      };
    }

    return {
      ok: true,
      paid: true,
      orderNumber: finalized.orderNumber || cleanOrderId,
      statusCode: 200,
    };
  }

  const latestAttempt = attempts[0];
  const latestStatus = String(latestAttempt?.payment_status || "").trim().toUpperCase();
  const isCancelled =
    latestStatus === "USER_DROPPED" || latestStatus === "CANCELLED" || cfStatus === "TERMINATED";

  const reason =
    latestAttempt?.payment_message ||
    (isCancelled ? "Customer dropped or cancelled payment" : `Cashfree order status: ${cfStatus}`);

  await recordCashfreePaymentAttemptFailure({
    orderNumber: cleanOrderId,
    cfOrderId: cfOrder.cf_order_id !== undefined ? String(cfOrder.cf_order_id) : undefined,
    reason,
    status: isCancelled ? "CANCELLED" : "FAILED",
    rawPayload: JSON.stringify({ cfOrder, attempts }),
  }).catch(() => {});

  return {
    ok: false,
    paid: false,
    cancelled: isCancelled,
    orderNumber: cleanOrderId,
    statusCode: 400,
    message: isCancelled
      ? "Payment was cancelled. Your bag is saved — retry whenever ready."
      : "Payment was not completed. Your bag is saved — please try again.",
  };
}
