import { NextResponse } from "next/server";
import { razorpayClient } from "@/lib/payments/razorpay";
import prisma from "@/lib/db/prisma";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { isStaffOrAbove } from "@/lib/auth/jwt";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const rateLimit = await checkEndpointRateLimit(`razorpay-verify:ip:${ip}`, 10, 10);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many payment verification attempts. Please wait a few minutes.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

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

    // Update order & payment in database transaction
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true, payment: true, user: { select: { email: true, name: true } } },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, message: `Order #${orderNumber} not found.` },
        { status: 404 }
      );
    }

    const activeUser = await getActiveSessionUser(req);
    if (order.userId && activeUser?.id !== order.userId && !(activeUser && isStaffOrAbove(activeUser.role))) {
      return NextResponse.json({ success: false, message: "Forbidden." }, { status: 403 });
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { orderNumber },
        data: {
          status: "PROCESSING",
          notes: order.notes
            ? `${order.notes} | Razorpay Txn: ${razorpayPaymentId || "SIMULATED"}`
            : `Razorpay Txn: ${razorpayPaymentId || "SIMULATED"}`,
        },
      });

      if (order.payment) {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: {
            status: "COMPLETED",
            transactionId: razorpayPaymentId || order.payment.transactionId,
            paymentProvider: razorpayClient.getIsLive() ? "razorpay" : "mock",
          },
        });
      }

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          status: "PROCESSING",
          note: `Payment verified (${razorpayPaymentId || razorpayOrderId})`,
          actor: activeUser?.email || order.guestEmail || "customer",
          actorType: "CUSTOMER",
        },
      });

      if (order.userId) {
        await tx.notification.create({
          data: {
            userId: order.userId,
            title: `Order #${order.orderNumber} Confirmed`,
            message: "Payment captured successfully. Your order is now being prepared.",
            type: "ORDER",
            link: `/track-order?order=${encodeURIComponent(order.orderNumber)}`,
          },
        });
      }

      return ord;
    });

    await createAuditLog({
      actorId: activeUser?.id || order.userId || undefined,
      actorEmail: activeUser?.email || order.guestEmail || undefined,
      actorRole: activeUser?.role || "CUSTOMER",
      action: "UPDATE",
      entity: "Payment",
      entityId: order.payment?.id || order.id,
      ipAddress: ip,
      afterState: { orderNumber: order.orderNumber, status: "COMPLETED", razorpayPaymentId },
    });

    const recipientEmail = order.user?.email || order.guestEmail;
    if (recipientEmail && order.payment?.status !== "COMPLETED") {
      await sendTransactionalEmail({
        to: recipientEmail,
        subject: `Order Confirmed — #${order.orderNumber}`,
        html: getOrderConfirmationEmailHtml({
          orderNumber: order.orderNumber,
          customerName: order.user?.name || order.guestName || "Customer",
          items: order.items,
          total: order.total,
          shippingAddress: order.shippingAddress,
        }),
      }).catch(() => {});
    }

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
