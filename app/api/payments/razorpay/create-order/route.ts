import { NextResponse } from "next/server";
import { razorpayClient } from "@/lib/payments/razorpay";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { isStaffOrAbove } from "@/lib/auth/jwt";
import { verifyGuestOtpCookie } from "@/lib/auth/guest-otp";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const rateLimit = await checkEndpointRateLimit(`razorpay-create:ip:${ip}`, 10, 10);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many payment initialization requests. Please wait a few minutes.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const { orderNumber, notes } = body;

    if (!orderNumber || typeof orderNumber !== "string") {
      return NextResponse.json(
        { success: false, message: "Order number is required." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: { payment: true },
    });

    if (!order || order.total <= 0) {
      return NextResponse.json(
        { success: false, message: "Order not found or invalid total." },
        { status: 404 }
      );
    }

    const activeUser = await getActiveSessionUser(req);
    const isAdmin = activeUser && isStaffOrAbove(activeUser.role);
    const isOwner = activeUser && order.userId === activeUser.id;
    const isGuestAllowed = !order.userId && verifyGuestOtpCookie(req, order.guestPhone);
    if (order.userId && !isOwner && !isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized for this order." }, { status: 403 });
    }
    if (!order.userId && !isOwner && !isAdmin && !isGuestAllowed && order.createdAt.getTime() < Date.now() - 30 * 60 * 1000) {
      return NextResponse.json({ success: false, message: "Order payment session expired." }, { status: 403 });
    }
    if (order.status === "CANCELLED" || order.payment?.status === "COMPLETED") {
      return NextResponse.json(
        { success: false, message: "This order cannot initiate another payment." },
        { status: 400 }
      );
    }

    const orderResult = await razorpayClient.createOrder({
      amount: order.total,
      receipt: order.orderNumber,
      notes: notes || {},
    });

    return NextResponse.json({
      success: true,
      order: orderResult,
      isLive: razorpayClient.getIsLive(),
      keyId: razorpayClient.getKeyId(),
    });
  } catch (err: any) {
    console.error("Create Razorpay Order Error:", err);
    return NextResponse.json(
      { success: false, message: err.message || "Failed to create payment order." },
      { status: 500 }
    );
  }
}
