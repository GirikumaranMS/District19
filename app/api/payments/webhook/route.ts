import { NextResponse } from "next/server";
import { razorpayClient } from "@/lib/payments/razorpay";
import prisma from "@/lib/db/prisma";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";

    const isValid = razorpayClient.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json({ message: "Invalid webhook signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    console.log("Received Razorpay Webhook Event:", event.event);

    if (event.event === "order.paid" || event.event === "payment.captured") {
      const paymentEntity = event.payload?.payment?.entity;
      const orderEntity = event.payload?.order?.entity;
      const receipt = orderEntity?.receipt;

      if (receipt) {
        await prisma.order.updateMany({
          where: { orderNumber: receipt },
          data: {
            status: "PROCESSING",
          },
        });
      }
    }

    return NextResponse.json({ status: "ok" });
  } catch (err: any) {
    console.error("Razorpay webhook handler error:", err);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
