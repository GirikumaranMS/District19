import { NextResponse } from "next/server";
import { razorpayClient } from "@/lib/payments/razorpay";
import prisma from "@/lib/db/prisma";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const body = await req.json();
    const {
      orderNumber,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = body;

    if (!orderNumber || !razorpayOrderId) {
      return NextResponse.json(
        { success: false, message: "Missing required order verification parameters." },
        { status: 400 }
      );
    }

    // Verify signature
    const isValid = razorpayClient.verifyPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId || "sim_pay_id",
      razorpaySignature: razorpaySignature || "sim_sig",
    });

    if (!isValid) {
      return NextResponse.json(
        { success: false, message: "Invalid payment signature verification failed." },
        { status: 400 }
      );
    }

    // Update order in database
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, message: `Order #${orderNumber} not found.` },
        { status: 404 }
      );
    }

    // Mark order as paid / processing
    const updatedOrder = await prisma.order.update({
      where: { orderNumber },
      data: {
        status: "PROCESSING",
        notes: order.notes
          ? `${order.notes} | Razorpay Txn: ${razorpayPaymentId || "SIMULATED"}`
          : `Razorpay Txn: ${razorpayPaymentId || "SIMULATED"}`,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Payment successfully verified and order marked as paid.",
      orderNumber: updatedOrder.orderNumber,
    });
  } catch (err: any) {
    console.error("Razorpay verification error:", err);
    return NextResponse.json(
      { success: false, message: err.message || "Failed to verify payment." },
      { status: 500 }
    );
  }
}
