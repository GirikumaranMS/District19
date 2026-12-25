import { NextResponse } from "next/server";
import { razorpayClient } from "@/lib/payments/razorpay";
import prisma from "@/lib/db/prisma";
import { createAuditLog } from "@/lib/audit/logger";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";

    const isValid = razorpayClient.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json({ message: "Invalid webhook signature" }, { status: 400 });
    }

    let event: any;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ message: "Malformed JSON payload" }, { status: 400 });
    }

    if (event.event === "order.paid" || event.event === "payment.captured") {
      const paymentEntity = event.payload?.payment?.entity;
      const orderEntity = event.payload?.order?.entity;
      const receipt = orderEntity?.receipt || paymentEntity?.notes?.orderNumber;
      const eventId = String(paymentEntity?.id || event.id || receipt);

      if (!receipt) {
        return NextResponse.json({ status: "ok", message: "No receipt or orderNumber provided in event" });
      }

      // Check existing order
      const existingOrder = await prisma.order.findUnique({
        where: { orderNumber: receipt },
        include: { payment: true, items: true, user: { select: { email: true, name: true } } },
      });

      if (!existingOrder) {
        return NextResponse.json({ message: "Order not found" }, { status: 404 });
      }

      if (typeof paymentEntity?.amount === "number") {
        const expectedPaise = Math.round(existingOrder.total * 100);
        if (Math.abs(paymentEntity.amount - expectedPaise) > 100) {
          return NextResponse.json(
            { message: "Payment amount mismatch against order total" },
            { status: 400 }
          );
        }
      }
      if (paymentEntity?.currency && String(paymentEntity.currency).toUpperCase() !== "INR") {
        return NextResponse.json({ message: "Invalid payment currency" }, { status: 400 });
      }

      // Atomic execution using DB transaction with WebhookEvent unique constraint
      try {
        await prisma.$transaction(async (tx) => {
          // 1. Insert WebhookEvent with unique eventId
          await tx.webhookEvent.create({
            data: {
              eventId,
              source: "razorpay",
              eventType: event.event,
              payload: rawBody,
              processed: true,
            },
          });

          // 2. Transition Order to PROCESSING
          await tx.order.update({
            where: { orderNumber: receipt },
            data: { status: "PROCESSING" },
          });

          // 3. Transition Payment to COMPLETED
          if (existingOrder.payment) {
            await tx.payment.update({
              where: { id: existingOrder.payment.id },
              data: {
                status: "COMPLETED",
                transactionId: paymentEntity?.id || existingOrder.payment.transactionId,
                paymentProvider: "RAZORPAY",
                rawResponse: paymentEntity ? JSON.stringify(paymentEntity) : existingOrder.payment.rawResponse,
              },
            });
          } else {
            await tx.payment.create({
              data: {
                orderId: existingOrder.id,
                paymentProvider: "RAZORPAY",
                transactionId: paymentEntity?.id || `WEBHOOK_${eventId}`,
                status: "COMPLETED",
                amount: existingOrder.total,
                currency: "INR",
                paymentMethod: "UPI",
                rawResponse: paymentEntity ? JSON.stringify(paymentEntity) : null,
              },
            });
          }

          await tx.orderEvent.create({
            data: {
              orderId: existingOrder.id,
              status: "PROCESSING",
              note: `Webhook ${event.event} confirmed (${eventId})`,
              actor: "razorpay-webhook",
              actorType: "SYSTEM",
            },
          });
        });
      } catch (txErr: any) {
        // P2002: Unique constraint failed on WebhookEvent (eventId already exists)
        if (txErr.code === "P2002" || txErr.message?.includes("Unique constraint failed")) {
          return NextResponse.json({
            status: "ok",
            message: "Event already processed (idempotent / concurrent duplicate skipped)",
            orderNumber: receipt,
          });
        }
        throw txErr;
      }

      // Audit Log
      await createAuditLog({
        actorId: "system/razorpay-webhook",
        actorRole: "SYSTEM",
        action: "UPDATE",
        entity: "Order",
        entityId: existingOrder.id,
        beforeState: {
          status: existingOrder.status,
          paymentStatus: existingOrder.payment?.status,
        },
        afterState: {
          status: "PROCESSING",
          paymentStatus: "COMPLETED",
          eventId,
        },
      });

      const recipientEmail = existingOrder.user?.email || existingOrder.guestEmail;
      if (recipientEmail && existingOrder.payment?.status !== "COMPLETED") {
        await sendTransactionalEmail({
          to: recipientEmail,
          subject: `Order Confirmed — #${existingOrder.orderNumber}`,
          html: getOrderConfirmationEmailHtml({
            orderNumber: existingOrder.orderNumber,
            customerName: existingOrder.user?.name || existingOrder.guestName || "Customer",
            items: existingOrder.items,
            total: existingOrder.total,
            shippingAddress: existingOrder.shippingAddress,
          }),
        }).catch(() => {});
      }

      return NextResponse.json({
        status: "ok",
        message: "Payment webhook processed successfully",
        orderNumber: receipt,
      });
    }

    if (event.event === "payment.failed") {
      const paymentEntity = event.payload?.payment?.entity;
      const receipt = paymentEntity?.notes?.orderNumber;
      const eventId = String(paymentEntity?.id || event.id || Date.now());
      if (receipt) {
        const order = await prisma.order.findUnique({
          where: { orderNumber: receipt },
          include: { payment: true },
        });
        if (order?.payment && order.payment.status === "PENDING") {
          await prisma.$transaction(async (tx) => {
            await tx.webhookEvent.create({
              data: { eventId, source: "razorpay", eventType: event.event, payload: rawBody, processed: true },
            });
            await tx.payment.update({
              where: { id: order.payment!.id },
              data: { status: "FAILED", rawResponse: rawBody },
            });
          }).catch(() => {});
        }
      }
      return NextResponse.json({ status: "ok", message: "Payment failure recorded" });
    }

    if (event.event === "refund.processed") {
      const refundEntity = event.payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id;
      const eventId = String(refundEntity?.id || event.id || Date.now());
      if (paymentId) {
        const payment = await prisma.payment.findFirst({ where: { transactionId: paymentId } });
        if (payment) {
          const refundedRupees = Number(refundEntity?.amount || 0) / 100;
          await prisma.$transaction(async (tx) => {
            await tx.webhookEvent.create({
              data: { eventId, source: "razorpay", eventType: event.event, payload: rawBody, processed: true },
            });
            await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } });
            await tx.order.update({
              where: { id: payment.orderId },
              data: { refundedAmount: refundedRupees || payment.amount },
            });
          }).catch(() => {});
        }
      }
      return NextResponse.json({ status: "ok", message: "Refund processed" });
    }

    return NextResponse.json({ status: "ok", message: `Event ${event.event} received and ignored` });
  } catch (error: any) {
    console.error("Webhook processing error:", error);
    return NextResponse.json({ message: "Internal webhook processing error" }, { status: 500 });
  }
}
