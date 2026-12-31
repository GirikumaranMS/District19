import { NextResponse } from "next/server";
import { z } from "zod";
import { validateCsrf } from "@/lib/security/csrf";
import { verifyRazorpayPaymentSignature } from "@/lib/razorpay/client";
import {
  finalizeRazorpayOrderPayment,
  recordRazorpayPaymentAttemptFailure,
} from "@/lib/orders/fulfill-online-order";

export const dynamic = "force-dynamic";

const verifySchema = z.discriminatedUnion("outcome", [
  z.object({
    outcome: z.literal("success"),
    orderNumber: z.string().trim().min(1),
    razorpay_order_id: z.string().trim().min(1),
    razorpay_payment_id: z.string().trim().min(1),
    razorpay_signature: z.string().trim().min(1),
    method: z.string().trim().optional(),
  }),
  z.object({
    outcome: z.enum(["failed", "cancelled"]),
    orderNumber: z.string().trim().min(1).optional(),
    razorpay_order_id: z.string().trim().optional(),
    reason: z.string().trim().max(300).optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const body = await req.json().catch(() => null);
    const normalized =
      body && !body.outcome && body.razorpay_payment_id
        ? { ...body, outcome: "success" }
        : body;

    const parsed = verifySchema.safeParse(normalized);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid payment verification details." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.outcome !== "success") {
      await recordRazorpayPaymentAttemptFailure({
        orderNumber: data.orderNumber,
        razorpayOrderId: data.razorpay_order_id,
        reason: data.reason || (data.outcome === "cancelled" ? "Modal closed by customer" : "Payment declined"),
        status: data.outcome === "cancelled" ? "CANCELLED" : "FAILED",
      }).catch(() => {});

      return NextResponse.json({
        success: false,
        status: data.outcome,
        message:
          data.outcome === "cancelled"
            ? "Payment was cancelled. Your bag is saved — try again whenever ready."
            : data.reason || "Payment could not be completed. Your bag is saved — please retry.",
      });
    }

    const validSignature = verifyRazorpayPaymentSignature({
      razorpayOrderId: data.razorpay_order_id,
      razorpayPaymentId: data.razorpay_payment_id,
      razorpaySignature: data.razorpay_signature,
    });

    if (!validSignature) {
      return NextResponse.json(
        {
          success: false,
          message: "Payment verification failed. Please do not retry if amount was debited — contact support.",
        },
        { status: 400 }
      );
    }

    const result = await finalizeRazorpayOrderPayment({
      orderNumber: data.orderNumber,
      razorpayOrderId: data.razorpay_order_id,
      razorpayPaymentId: data.razorpay_payment_id,
      razorpaySignature: data.razorpay_signature,
      method: data.method ?? null,
      source: "verify",
      eventId: `rzp_pay_${data.razorpay_payment_id}`,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message || "Payment verification failed." },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({
      success: true,
      orderNumber: result.orderNumber,
      duplicate: Boolean(result.duplicate || result.alreadyCompleted),
    });
  } catch (error) {
    console.error("[payments/verify] Unexpected error:", error);
    return NextResponse.json(
      { success: false, message: "Could not verify payment right now. Please contact support if charged." },
      { status: 500 }
    );
  }
}
