import { NextResponse } from "next/server";
import Stripe from "stripe";
import prisma from "@/lib/db/prisma";
import { getStripeClient } from "@/lib/stripe/client";
import { createAuditLog } from "@/lib/audit/logger";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");

  if (!webhookSecret || !sig) {
    return NextResponse.json(
      { message: "Missing Stripe webhook secret or signature header." },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  let event: Stripe.Event;

  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err: any) {
    console.error("Stripe webhook signature verification failed:", err?.message);
    return NextResponse.json({ message: "Invalid Stripe webhook signature" }, { status: 400 });
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderNumber = session.metadata?.orderNumber;
    const orderId = session.metadata?.orderId;

    if (!orderNumber && !orderId) {
      return NextResponse.json({ received: true, ignored: "No order metadata" });
    }

    const existingOrder = await prisma.order.findFirst({
      where: orderId ? { id: orderId } : { orderNumber },
      include: {
        items: true,
        payment: true,
        user: { select: { id: true, email: true, name: true } },
      },
    });

    if (!existingOrder) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    // Verify paid currency/amount in INR paise
    if (session.currency && session.currency.toLowerCase() !== "inr") {
      return NextResponse.json({ message: "Invalid currency" }, { status: 400 });
    }
    if (typeof session.amount_total === "number") {
      const expectedPaise = Math.round(existingOrder.total * 100);
      if (Math.abs(session.amount_total - expectedPaise) > 100) {
        return NextResponse.json({ message: "Amount mismatch against order total" }, { status: 400 });
      }
    }

    const paymentIntentId =
      typeof session.payment_intent === "string" ? session.payment_intent : null;

    try {
      await prisma.$transaction(async (tx) => {
        // 1. Idempotency guard via unique WebhookEvent.eventId
        await tx.webhookEvent.create({
          data: {
            eventId: event.id,
            source: "stripe",
            eventType: event.type,
            payload: rawBody,
            processed: true,
          },
        });

        // 2. Update Order & Payment
        await tx.order.update({
          where: { id: existingOrder.id },
          data: { status: "PROCESSING" },
        });

        if (existingOrder.payment) {
          await tx.payment.update({
            where: { id: existingOrder.payment.id },
            data: {
              paymentProvider: "stripe",
              status: "COMPLETED",
              stripeSessionId: session.id,
              stripePaymentIntentId: paymentIntentId,
              stripeCustomerId: typeof session.customer === "string" ? session.customer : null,
              transactionId: paymentIntentId || session.id,
              rawResponse: JSON.stringify(session),
            },
          });
        } else {
          await tx.payment.create({
            data: {
              orderId: existingOrder.id,
              paymentProvider: "stripe",
              stripeSessionId: session.id,
              stripePaymentIntentId: paymentIntentId,
              transactionId: paymentIntentId || session.id,
              status: "COMPLETED",
              amount: existingOrder.total,
              currency: "INR",
              paymentMethod: "CARD",
              rawResponse: JSON.stringify(session),
            },
          });
        }

        // 3. Decrement ProductVariant & BlankStock safely (skip if already deducted for this order)
        const existingDeductions = await tx.stockMovement.count({
          where: { referenceId: existingOrder.id, type: "ORDER_DEDUCTION" },
        });

        if (existingDeductions === 0) {
          for (const item of existingOrder.items) {
            if (item.variantId) {
              const variant = await tx.productVariant.findUnique({
                where: { id: item.variantId },
                select: { stock: true },
              });
              const updated = await tx.productVariant.updateMany({
                where: { id: item.variantId, stock: { gte: item.quantity } },
                data: { stock: { decrement: item.quantity } },
              });
              if (updated.count === 0) {
                throw new Error(`OUT_OF_STOCK:${item.productName} (${item.size})`);
              }
              await tx.stockMovement.create({
                data: {
                  referenceId: existingOrder.id,
                  itemType: "READY_PRODUCT",
                  itemId: item.variantId,
                  itemName: `${item.productName} (${item.size})`,
                  type: "ORDER_DEDUCTION",
                  quantity: -item.quantity,
                  previousStock: variant?.stock ?? item.quantity,
                  newStock: (variant?.stock ?? item.quantity) - item.quantity,
                  reason: `Stripe Checkout #${existingOrder.orderNumber}`,
                  userId: existingOrder.userId,
                },
              });
            } else if (item.garmentSlug && item.gsm) {
              const blank = await tx.blankStock.findFirst({
                where: {
                  garmentSlug: item.garmentSlug,
                  size: item.size,
                  gsm: item.gsm,
                  colorName: { equals: item.color, mode: "insensitive" },
                },
              });
              if (blank) {
                const decBlank = await tx.blankStock.updateMany({
                  where: { id: blank.id, available: { gte: item.quantity } },
                  data: {
                    onHand: { decrement: item.quantity },
                    available: { decrement: item.quantity },
                  },
                });
                if (decBlank.count > 0) {
                  await tx.stockMovement.create({
                    data: {
                      referenceId: existingOrder.id,
                      itemType: "BLANK",
                      itemId: blank.id,
                      itemName: `${blank.garmentName} · ${blank.colorName} · ${blank.size} (${blank.gsm} GSM)`,
                      type: "ORDER_DEDUCTION",
                      quantity: -item.quantity,
                      previousStock: blank.available,
                      newStock: blank.available - item.quantity,
                      reason: `Custom Stripe Order #${existingOrder.orderNumber}`,
                      userId: existingOrder.userId,
                    },
                  });
                }
              }
            }
          }
        }

        // 4. Record coupon usage cleanly
        if (existingOrder.couponCode) {
          const coupon = await tx.coupon.findUnique({
            where: { code: existingOrder.couponCode },
          });
          if (coupon) {
            const alreadyRecorded = await tx.couponUsage.count({
              where: { couponId: coupon.id, orderId: existingOrder.id },
            });
            if (alreadyRecorded === 0) {
              await tx.coupon.update({
                where: { id: coupon.id },
                data: { usageCount: { increment: 1 } },
              });
              await tx.couponUsage.create({
                data: {
                  couponId: coupon.id,
                  orderId: existingOrder.id,
                  userId: existingOrder.userId,
                },
              });
            }
          }
        }

        // 5. Clear customer's DB cart
        if (existingOrder.userId) {
          const cart = await tx.cart.findUnique({
            where: { userId: existingOrder.userId },
          });
          if (cart) {
            await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
          }
        }

        await tx.orderEvent.create({
          data: {
            orderId: existingOrder.id,
            status: "PROCESSING",
            note: `Stripe Checkout confirmed (${paymentIntentId || session.id})`,
            actor: "stripe-webhook",
            actorType: "SYSTEM",
          },
        });
      },
      { maxWait: 10000, timeout: 15000 }
    );
    } catch (txErr: any) {
      if (txErr.code === "P2002" || txErr.message?.includes("Unique constraint failed")) {
        return NextResponse.json({
          received: true,
          duplicate: true,
          orderNumber: existingOrder.orderNumber,
        });
      }
      console.error("Stripe webhook fulfillment error:", txErr);
      return NextResponse.json({ message: "Webhook fulfillment error" }, { status: 500 });
    }

    await createAuditLog({
      actorId: "system/stripe-webhook",
      actorRole: "SYSTEM",
      action: "STATUS_CHANGE",
      entity: "Order",
      entityId: existingOrder.id,
      afterState: {
        orderNumber: existingOrder.orderNumber,
        status: "PROCESSING",
        stripeSessionId: session.id,
        stripePaymentIntentId: paymentIntentId,
      },
    });

    const recipientEmail = existingOrder.user?.email || existingOrder.guestEmail;
    if (recipientEmail) {
      let parsedShippingAddress: any = {};
      try {
        parsedShippingAddress =
          typeof existingOrder.shippingAddress === "string"
            ? JSON.parse(existingOrder.shippingAddress)
            : existingOrder.shippingAddress || {};
      } catch {
        parsedShippingAddress = {};
      }
      sendTransactionalEmail({
        to: recipientEmail,
        subject: `Order Confirmed: #${existingOrder.orderNumber} — District19`,
        html: getOrderConfirmationEmailHtml({
          orderNumber: existingOrder.orderNumber,
          customerName: existingOrder.user?.name || existingOrder.guestName || "Customer",
          total: existingOrder.total,
          items: existingOrder.items,
          shippingAddress: parsedShippingAddress,
        }),
      }).catch((err) => console.error("Confirmation email failed:", err));
    }

    return NextResponse.json({
      received: true,
      orderNumber: existingOrder.orderNumber,
    });
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    if (orderId) {
      await prisma.payment
        .updateMany({
          where: { orderId, status: "PENDING" },
          data: { status: "FAILED" },
        })
        .catch(() => {});
    }
  }

  return NextResponse.json({ received: true, type: event.type });
}
