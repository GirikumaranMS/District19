import prisma from "@/lib/db/prisma";
import { createAuditLog } from "@/lib/audit/logger";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";

export interface FulfillRazorpayOrderInput {
  orderId?: string;
  orderNumber?: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string | null;
  paidAmountPaise?: number;
  currency?: string | null;
  method?: string | null;
  source: "verify" | "webhook";
  eventId?: string;
  rawPayload?: string;
}

export interface FulfillRazorpayOrderResult {
  ok: boolean;
  duplicate?: boolean;
  alreadyCompleted?: boolean;
  orderNumber?: string;
  statusCode: number;
  message?: string;
}

function normalizePaymentMethodLabel(raw?: string | null): string {
  const upper = String(raw || "").trim().toUpperCase();
  if (upper === "UPI") return "UPI";
  if (upper === "NETBANKING") return "NETBANKING";
  if (upper === "CARD") return "CARD";
  return "UPI";
}

export async function finalizeRazorpayOrderPayment(
  input: FulfillRazorpayOrderInput
): Promise<FulfillRazorpayOrderResult> {
  const whereClause = input.orderId
    ? { id: input.orderId }
    : input.orderNumber
      ? { orderNumber: input.orderNumber }
      : {
          OR: [
            { payment: { is: { transactionId: input.razorpayOrderId } } },
            { payment: { is: { rawResponse: { contains: input.razorpayOrderId } } } },
          ],
        };

  const existingOrder = await prisma.order.findFirst({
    where: whereClause,
    include: {
      items: true,
      payment: true,
      user: { select: { id: true, email: true, name: true } },
    },
  });

  if (!existingOrder) {
    return { ok: false, statusCode: 404, message: "Order not found." };
  }

  if (input.currency && input.currency.toLowerCase() !== "inr") {
    return { ok: false, statusCode: 400, message: "Unsupported currency." };
  }

  if (typeof input.paidAmountPaise === "number") {
    const expectedPaise = Math.round(existingOrder.total * 100);
    if (Math.abs(input.paidAmountPaise - expectedPaise) > 100) {
      return { ok: false, statusCode: 400, message: "Paid amount mismatch." };
    }
  }

  // If webhook replay hits an already-paid order with a unique eventId, record/reject duplicates cleanly
  if (existingOrder.payment?.status === "COMPLETED") {
    if (input.eventId) {
      try {
        await prisma.webhookEvent.create({
          data: {
            eventId: input.eventId,
            source: "razorpay",
            eventType: `razorpay.${input.source}`,
            payload: input.rawPayload ?? null,
            processed: true,
          },
        });
      } catch (err: any) {
        if (err?.code === "P2002" || String(err?.message).includes("Unique constraint failed")) {
          return {
            ok: true,
            duplicate: true,
            alreadyCompleted: true,
            orderNumber: existingOrder.orderNumber,
            statusCode: 200,
          };
        }
      }
    }
    return {
      ok: true,
      alreadyCompleted: true,
      orderNumber: existingOrder.orderNumber,
      statusCode: 200,
    };
  }

  const eventKey = input.eventId || `rzp_${input.source}_${input.razorpayPaymentId}`;

  try {
    await prisma.$transaction(
      async (tx) => {
        if (input.eventId) {
          await tx.webhookEvent.create({
            data: {
              eventId: eventKey,
              source: "razorpay",
              eventType: `razorpay.${input.source}`,
              payload: input.rawPayload ?? null,
              processed: true,
            },
          });
        }

        await tx.order.update({
          where: { id: existingOrder.id },
          data: {
            status: existingOrder.status === "PENDING" ? "PROCESSING" : existingOrder.status,
          },
        });

        const rawRecord = JSON.stringify({
          razorpayOrderId: input.razorpayOrderId,
          razorpayPaymentId: input.razorpayPaymentId,
          ...(input.razorpaySignature ? { razorpaySignature: input.razorpaySignature } : {}),
          source: input.source,
        });

        if (existingOrder.payment) {
          await tx.payment.update({
            where: { id: existingOrder.payment.id },
            data: {
              paymentProvider: "razorpay",
              status: "COMPLETED",
              transactionId: input.razorpayPaymentId,
              paymentMethod: input.method
                ? normalizePaymentMethodLabel(input.method)
                : existingOrder.payment.paymentMethod,
              rawResponse: rawRecord,
            },
          });
        } else {
          await tx.payment.create({
            data: {
              orderId: existingOrder.id,
              paymentProvider: "razorpay",
              transactionId: input.razorpayPaymentId,
              status: "COMPLETED",
              amount: existingOrder.total,
              currency: "INR",
              paymentMethod: normalizePaymentMethodLabel(input.method),
              rawResponse: rawRecord,
            },
          });
        }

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
                  reason: `Razorpay Payment #${existingOrder.orderNumber}`,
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
                      reason: `Custom Razorpay Order #${existingOrder.orderNumber}`,
                      userId: existingOrder.userId,
                    },
                  });
                }
              }
            }
          }
        }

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

        if (existingOrder.userId) {
          const cart = await tx.cart.findUnique({
            where: { userId: existingOrder.userId },
          });
          if (cart) {
            await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
          }

          await tx.notification.create({
            data: {
              userId: existingOrder.userId,
              title: `Order #${existingOrder.orderNumber} Confirmed`,
              message: "Payment received via Razorpay. Your order is queued for preparation.",
              type: "ORDER",
              link: `/track-order?order=${encodeURIComponent(existingOrder.orderNumber)}`,
            },
          });
        }

        await tx.orderEvent.create({
          data: {
            orderId: existingOrder.id,
            status: "PROCESSING",
            note: `Razorpay payment confirmed (${input.razorpayPaymentId}) via ${input.source}.`,
            actor: input.source === "webhook" ? "razorpay-webhook" : "razorpay-verify",
            actorType: "SYSTEM",
          },
        });
      },
      { maxWait: 10000, timeout: 15000 }
    );
  } catch (txErr: any) {
    if (txErr?.code === "P2002" || String(txErr?.message).includes("Unique constraint failed")) {
      return {
        ok: true,
        duplicate: true,
        orderNumber: existingOrder.orderNumber,
        statusCode: 200,
      };
    }
    if (String(txErr?.message).startsWith("OUT_OF_STOCK:")) {
      return {
        ok: false,
        statusCode: 409,
        message: "One or more items went out of stock before payment completed.",
      };
    }
    console.error(`[razorpay-${input.source}] Order fulfillment error:`, txErr);
    return {
      ok: false,
      statusCode: 500,
      message: "Could not finalize payment right now. Please contact support if amount was debited.",
    };
  }

  await createAuditLog({
    actorId: existingOrder.userId || undefined,
    actorEmail: existingOrder.guestEmail || existingOrder.user?.email || undefined,
    action: "UPDATE",
    entity: "Payment",
    entityId: existingOrder.id,
    afterState: {
      orderNumber: existingOrder.orderNumber,
      provider: "razorpay",
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
      source: input.source,
      total: existingOrder.total,
    },
  }).catch(() => {});

  const recipient = existingOrder.guestEmail || existingOrder.user?.email;
  if (recipient) {
    await sendTransactionalEmail({
      to: recipient,
      subject: `Order Confirmed — #${existingOrder.orderNumber}`,
      html: getOrderConfirmationEmailHtml({
        orderNumber: existingOrder.orderNumber,
        customerName: existingOrder.guestName || existingOrder.user?.name || "Customer",
        items: existingOrder.items,
        total: existingOrder.total,
        shippingAddress: existingOrder.shippingAddress,
      }),
    }).catch(() => {});
  }

  return {
    ok: true,
    orderNumber: existingOrder.orderNumber,
    statusCode: 200,
  };
}

export async function recordRazorpayPaymentAttemptFailure(params: {
  orderNumber?: string;
  orderId?: string;
  razorpayOrderId?: string;
  reason: string;
  status: "FAILED" | "CANCELLED";
  rawPayload?: string;
}) {
  const existingOrder = await prisma.order.findFirst({
    where: params.orderId
      ? { id: params.orderId }
      : params.orderNumber
        ? { orderNumber: params.orderNumber }
        : params.razorpayOrderId
          ? { payment: { is: { transactionId: params.razorpayOrderId } } }
          : { id: "__nonexistent__" },
    include: { payment: true },
  });

  if (!existingOrder || existingOrder.payment?.status === "COMPLETED") {
    return;
  }

  await prisma.$transaction([
    ...(existingOrder.payment
      ? [
          prisma.payment.update({
            where: { id: existingOrder.payment.id },
            data: {
              status: "FAILED",
              ...(params.rawPayload ? { rawResponse: params.rawPayload } : {}),
            },
          }),
        ]
      : []),
    prisma.orderEvent.create({
      data: {
        orderId: existingOrder.id,
        status: existingOrder.status,
        note:
          params.status === "CANCELLED"
            ? `Customer cancelled Razorpay checkout (${params.reason}).`
            : `Razorpay payment failed (${params.reason}).`,
        actor: "razorpay",
        actorType: "SYSTEM",
      },
    }),
  ]);
}
