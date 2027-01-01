import prisma from "@/lib/db/prisma";
import { createAuditLog } from "@/lib/audit/logger";
import {
  buildOrderCancelledOrRefundEmail,
  buildOrderConfirmedEmail,
  buildPaymentFailedEmail,
} from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";
import { invalidateProductCache } from "@/lib/cache/redis";

export interface FulfillCashfreeOrderInput {
  orderId?: string;
  orderNumber: string;
  cfOrderId?: string | null;
  cfPaymentId?: string | null;
  paidAmountInr?: number;
  currency?: string | null;
  paymentGroup?: string | null;
  source: "return" | "verify" | "webhook";
  eventId?: string;
  rawPayload?: string;
}

export interface FulfillCashfreeOrderResult {
  ok: boolean;
  duplicate?: boolean;
  alreadyCompleted?: boolean;
  orderNumber?: string;
  statusCode: number;
  message?: string;
}

function normalizeCashfreeMethodLabel(raw?: string | null): string {
  const upper = String(raw || "").trim().toUpperCase();
  if (upper.includes("UPI")) return "UPI";
  if (upper.includes("NET") || upper === "NB") return "NETBANKING";
  if (upper.includes("CARD") || upper === "CC" || upper === "DC") return "CARD";
  return "UPI";
}

async function findOrderByCashfreeRefs(refs: {
  orderId?: string;
  orderNumber?: string;
  cfOrderId?: string;
  cfPaymentId?: string;
}) {
  if (refs.orderId) {
    return prisma.order.findFirst({
      where: { id: refs.orderId },
      include: {
        items: true,
        payment: true,
        user: { select: { id: true, email: true, name: true } },
      },
    });
  }

  const orConditions: any[] = [];
  if (refs.orderNumber) {
    orConditions.push({ orderNumber: refs.orderNumber });
  }
  if (refs.cfPaymentId) {
    orConditions.push({ payment: { is: { transactionId: refs.cfPaymentId } } });
    orConditions.push({ payment: { is: { rawResponse: { contains: refs.cfPaymentId } } } });
  }
  if (refs.cfOrderId) {
    orConditions.push({ payment: { is: { transactionId: refs.cfOrderId } } });
    orConditions.push({ payment: { is: { rawResponse: { contains: refs.cfOrderId } } } });
  }

  if (orConditions.length === 0) return null;

  return prisma.order.findFirst({
    where: { OR: orConditions },
    include: {
      items: true,
      payment: true,
      user: { select: { id: true, email: true, name: true } },
    },
  });
}

export async function finalizeCashfreeOrderPayment(
  input: FulfillCashfreeOrderInput
): Promise<FulfillCashfreeOrderResult> {
  const existingOrder = await findOrderByCashfreeRefs({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    cfOrderId: input.cfOrderId || undefined,
    cfPaymentId: input.cfPaymentId || undefined,
  });

  if (!existingOrder) {
    return { ok: false, statusCode: 404, message: "Order not found for transaction." };
  }

  if (input.currency && input.currency.trim().toUpperCase() !== "INR") {
    return { ok: false, statusCode: 400, message: "Unsupported currency." };
  }

  if (typeof input.paidAmountInr === "number") {
    if (
      !Number.isFinite(input.paidAmountInr) ||
      Math.abs(input.paidAmountInr - existingOrder.total) > 0.01
    ) {
      return { ok: false, statusCode: 400, message: "Paid amount mismatch." };
    }
  }

  if (existingOrder.payment?.status === "COMPLETED") {
    if (input.eventId) {
      try {
        await prisma.webhookEvent.create({
          data: {
            eventId: input.eventId,
            source: "cashfree",
            eventType: `cashfree.${input.source}`,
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

  const eventKey =
    input.eventId || `cf_${input.source}_${input.cfPaymentId || input.orderNumber}`;

  try {
    await prisma.$transaction(
      async (tx) => {
        if (input.eventId) {
          await tx.webhookEvent.create({
            data: {
              eventId: eventKey,
              source: "cashfree",
              eventType: `cashfree.${input.source}`,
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
          orderId: existingOrder.orderNumber,
          cfOrderId: input.cfOrderId || null,
          cfPaymentId: input.cfPaymentId || null,
          paymentGroup: input.paymentGroup || null,
          source: input.source,
        });

        const resolvedTxnId =
          input.cfPaymentId || input.cfOrderId || existingOrder.payment?.transactionId || existingOrder.orderNumber;

        if (existingOrder.payment) {
          await tx.payment.update({
            where: { id: existingOrder.payment.id },
            data: {
              paymentProvider: "cashfree",
              status: "COMPLETED",
              transactionId: resolvedTxnId,
              paymentMethod: input.paymentGroup
                ? normalizeCashfreeMethodLabel(input.paymentGroup)
                : existingOrder.payment.paymentMethod,
              rawResponse: rawRecord,
            },
          });
        } else {
          await tx.payment.create({
            data: {
              orderId: existingOrder.id,
              paymentProvider: "cashfree",
              transactionId: resolvedTxnId,
              status: "COMPLETED",
              amount: existingOrder.total,
              currency: "INR",
              paymentMethod: normalizeCashfreeMethodLabel(input.paymentGroup),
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
                  reason: `Cashfree Payment #${existingOrder.orderNumber}`,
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
                      reason: `Custom Cashfree Order #${existingOrder.orderNumber}`,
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
              message: "Payment received via Cashfree. Your order is queued for preparation.",
              type: "ORDER",
              link: `/track-order?order=${encodeURIComponent(existingOrder.orderNumber)}`,
            },
          });
        }

        await tx.orderEvent.create({
          data: {
            orderId: existingOrder.id,
            status: "PROCESSING",
            note: `Cashfree payment confirmed (${
              input.cfPaymentId ? `cf_payment_id: ${input.cfPaymentId}` : existingOrder.orderNumber
            }) via ${input.source}.`,
            actor: `cashfree-${input.source}`,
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
    console.error(`[cashfree-${input.source}] Order fulfillment error:`, txErr);
    return {
      ok: false,
      statusCode: 500,
      message: "Could not finalize payment right now. Please contact support if amount was debited.",
    };
  }

  await invalidateProductCache().catch(() => {});

  await createAuditLog({
    actorId: existingOrder.userId || undefined,
    actorEmail: existingOrder.guestEmail || existingOrder.user?.email || undefined,
    action: "UPDATE",
    entity: "Payment",
    entityId: existingOrder.id,
    afterState: {
      orderNumber: existingOrder.orderNumber,
      provider: "cashfree",
      cfOrderId: input.cfOrderId || null,
      cfPaymentId: input.cfPaymentId || null,
      source: input.source,
      total: existingOrder.total,
    },
  }).catch(() => {});

  const recipient = existingOrder.guestEmail || existingOrder.user?.email;
  if (recipient) {
    const confirmed = buildOrderConfirmedEmail({
      orderNumber: existingOrder.orderNumber,
      customerName: existingOrder.guestName || existingOrder.user?.name || "Customer",
      items: existingOrder.items,
      shippingFee: existingOrder.shippingFee,
      discount: existingOrder.discount,
      total: existingOrder.total,
      shippingAddress: existingOrder.shippingAddress,
    });
    await enqueueEmail({
      idempotencyKey: `order-placed:${existingOrder.id}`,
      type: "ORDER_PLACED",
      category: "ORDER",
      priority: EMAIL_PRIORITY.TRANSACTIONAL,
      recipient,
      subject: confirmed.subject,
      html: confirmed.html,
      text: confirmed.text,
      payloadMeta: {
        orderNumber: existingOrder.orderNumber,
        total: existingOrder.total,
        source: input.source,
      },
      relatedEntity: "Order",
      relatedEntityId: existingOrder.id,
    }).catch(() => {});
  }

  return {
    ok: true,
    orderNumber: existingOrder.orderNumber,
    statusCode: 200,
  };
}

export async function recordCashfreePaymentAttemptFailure(params: {
  orderNumber?: string;
  orderId?: string;
  cfOrderId?: string;
  reason: string;
  status: "FAILED" | "CANCELLED";
  rawPayload?: string;
}) {
  const existingOrder = await findOrderByCashfreeRefs({
    orderId: params.orderId,
    orderNumber: params.orderNumber,
    cfOrderId: params.cfOrderId,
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
            ? `Customer cancelled Cashfree checkout (${params.reason}).`
            : `Cashfree payment failed (${params.reason}).`,
        actor: "cashfree",
        actorType: "SYSTEM",
      },
    }),
  ]);

  const recipient = existingOrder.guestEmail || existingOrder.user?.email;
  if (recipient) {
    const failedEmail = buildPaymentFailedEmail({
      orderNumber: existingOrder.orderNumber,
      customerName: existingOrder.guestName || existingOrder.user?.name || "Customer",
      amount: existingOrder.total,
      reason: params.reason,
    });
    await enqueueEmail({
      idempotencyKey: `payment-failed:${existingOrder.id}:${params.cfOrderId || params.status}`,
      type: "PAYMENT_FAILED",
      category: "ORDER",
      priority: EMAIL_PRIORITY.TRANSACTIONAL,
      recipient,
      subject: failedEmail.subject,
      html: failedEmail.html,
      text: failedEmail.text,
      payloadMeta: {
        orderNumber: existingOrder.orderNumber,
        status: params.status,
        reason: params.reason.slice(0, 120),
      },
      relatedEntity: "Order",
      relatedEntityId: existingOrder.id,
    }).catch(() => {});
  }
}

export async function recordCashfreeRefundEvent(params: {
  orderNumber?: string;
  cfPaymentId?: string;
  refundId?: string;
  refundAmountInr: number;
  refundStatus: string;
  refundArn?: string;
  refundNote?: string;
  rawPayload?: string;
}): Promise<{ ok: boolean; duplicate?: boolean; statusCode: number; orderNumber?: string; message?: string }> {
  const existingOrder = await findOrderByCashfreeRefs({
    orderNumber: params.orderNumber,
    cfPaymentId: params.cfPaymentId,
  });
  if (!existingOrder) {
    return { ok: false, statusCode: 404, message: "Order not found for refund webhook." };
  }

  const normalizedStatus = params.refundStatus.trim().toLowerCase();
  const refId = params.refundId || params.cfPaymentId || existingOrder.id;
  const eventKey = `cf_refund_${refId}_${normalizedStatus}`;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          eventId: eventKey,
          source: "cashfree",
          eventType: `cashfree.refund.${normalizedStatus}`,
          payload: params.rawPayload ?? null,
          processed: true,
        },
      });

      const isSuccess = normalizedStatus === "success" || normalizedStatus === "processed";
      const currentRefunded = Number(existingOrder.refundedAmount ?? 0);
      const nextRefunded = isSuccess
        ? Math.min(existingOrder.total, currentRefunded + Math.max(0, params.refundAmountInr))
        : currentRefunded;

      if (isSuccess && existingOrder.payment) {
        await tx.payment.update({
          where: { id: existingOrder.payment.id },
          data: {
            status: nextRefunded >= existingOrder.total ? "REFUNDED" : existingOrder.payment.status,
          },
        });
      }

      if (isSuccess) {
        await tx.order.update({
          where: { id: existingOrder.id },
          data: {
            refundedAmount: nextRefunded,
            ...(nextRefunded >= existingOrder.total ? { status: "CANCELLED" } : {}),
          },
        });
      }

      const detailParts = [
        `Cashfree Refund ${isSuccess ? "succeeded" : `status: ${normalizedStatus}`}`,
        `Amount: ₹${params.refundAmountInr.toFixed(2)}`,
        params.refundId ? `Refund ID: ${params.refundId}` : "",
        params.refundArn ? `ARN: ${params.refundArn}` : "",
        params.refundNote ? `Note: ${params.refundNote}` : "",
      ].filter(Boolean);

      await tx.orderEvent.create({
        data: {
          orderId: existingOrder.id,
          status: existingOrder.status,
          note: detailParts.join(" · "),
          actor: "cashfree-webhook",
          actorType: "SYSTEM",
        },
      });
    });
  } catch (err: any) {
    if (err?.code === "P2002" || String(err?.message).includes("Unique constraint failed")) {
      return {
        ok: true,
        duplicate: true,
        statusCode: 200,
        orderNumber: existingOrder.orderNumber,
      };
    }
    throw err;
  }

  await createAuditLog({
    action: "UPDATE",
    entity: "Payment",
    entityId: existingOrder.id,
    afterState: {
      event: "cashfree_refund",
      refundId: params.refundId || null,
      refundAmountInr: params.refundAmountInr,
      refundStatus: normalizedStatus,
    },
  }).catch(() => {});

  const isSuccess = normalizedStatus === "success" || normalizedStatus === "processed";
  const recipient = existingOrder.guestEmail || existingOrder.user?.email;
  if (isSuccess && recipient) {
    const refundEmail = buildOrderCancelledOrRefundEmail({
      orderNumber: existingOrder.orderNumber,
      items: existingOrder.items,
      refundAmount: params.refundAmountInr > 0 ? params.refundAmountInr : existingOrder.total,
      refundMethod: existingOrder.payment?.paymentMethod || "Original payment method",
      refundStatus: "Completed",
      isRefundCompletionNotice: true,
    });
    await enqueueEmail({
      idempotencyKey: `refund-completed:${existingOrder.id}:${params.refundId || normalizedStatus}`,
      type: "REFUND_COMPLETED",
      category: "ORDER",
      priority: EMAIL_PRIORITY.TRANSACTIONAL,
      recipient,
      subject: refundEmail.subject,
      html: refundEmail.html,
      text: refundEmail.text,
      payloadMeta: {
        orderNumber: existingOrder.orderNumber,
        refundId: params.refundId || null,
        refundAmountInr: params.refundAmountInr,
      },
      relatedEntity: "Order",
      relatedEntityId: existingOrder.id,
    }).catch(() => {});
  }

  return { ok: true, statusCode: 200, orderNumber: existingOrder.orderNumber };
}

export async function recordCashfreeDisputeEvent(params: {
  orderNumber?: string;
  cfPaymentId?: string;
  disputeId: string;
  disputeStatus: string;
  disputeAmount?: number;
  reasonDescription?: string;
  rawPayload?: string;
}): Promise<{ ok: boolean; duplicate?: boolean; statusCode: number; orderNumber?: string; message?: string }> {
  const existingOrder = await findOrderByCashfreeRefs({
    orderNumber: params.orderNumber,
    cfPaymentId: params.cfPaymentId,
  });
  if (!existingOrder) {
    return { ok: false, statusCode: 404, message: "Order not found for dispute webhook." };
  }

  const eventKey = `cf_dispute_${params.disputeId}_${params.disputeStatus.trim().toLowerCase().replace(/\s+/g, "_")}`;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          eventId: eventKey,
          source: "cashfree",
          eventType: "cashfree.dispute",
          payload: params.rawPayload ?? null,
          processed: true,
        },
      });

      const holdEligible = !["DELIVERED", "CANCELLED"].includes(existingOrder.status);
      if (holdEligible) {
        await tx.order.update({
          where: { id: existingOrder.id },
          data: { status: "ON_HOLD" },
        });
      }

      const detailParts = [
        `Cashfree Dispute (${params.disputeId})`,
        `Status: ${params.disputeStatus}`,
        typeof params.disputeAmount === "number" && Number.isFinite(params.disputeAmount)
          ? `Amount: ₹${params.disputeAmount.toFixed(2)}`
          : "",
        params.reasonDescription ? `Reason: ${params.reasonDescription}` : "",
      ].filter(Boolean);

      await tx.orderEvent.create({
        data: {
          orderId: existingOrder.id,
          status: holdEligible ? "ON_HOLD" : existingOrder.status,
          note: detailParts.join(" · "),
          actor: "cashfree-webhook",
          actorType: "SYSTEM",
        },
      });
    });
  } catch (err: any) {
    if (err?.code === "P2002" || String(err?.message).includes("Unique constraint failed")) {
      return {
        ok: true,
        duplicate: true,
        statusCode: 200,
        orderNumber: existingOrder.orderNumber,
      };
    }
    throw err;
  }

  await createAuditLog({
    action: "STATUS_CHANGE",
    entity: "Order",
    entityId: existingOrder.id,
    afterState: {
      event: "cashfree_dispute",
      disputeId: params.disputeId,
      disputeStatus: params.disputeStatus,
      disputeAmount: params.disputeAmount ?? null,
    },
  }).catch(() => {});

  return { ok: true, statusCode: 200, orderNumber: existingOrder.orderNumber };
}
