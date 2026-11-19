import { NextResponse } from "next/server";
import { razorpayClient } from "@/lib/payments/razorpay";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;
    const body = await req.json();
    const { orderNumber, amount, notes } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { success: false, message: "Valid order amount is required." },
        { status: 400 }
      );
    }

    const receipt = orderNumber || `RCP_${Date.now()}`;
    const orderResult = await razorpayClient.createOrder({
      amount,
      receipt,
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
