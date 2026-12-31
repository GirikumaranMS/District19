import prisma from "@/lib/db/prisma";
import { createAuditLog } from "@/lib/audit/logger";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getOrderConfirmationEmailHtml } from "@/lib/email/templates";

export interface FulfillPayuOrderInput {
  orderId?: string;
  orderNumber?: string;
  txnid: string;
  mihpayid?: string | null;
  paidAmountInr?: number;
  mode?: string | null;
  source: "success" | "webhook";
  eventId?: string;
  rawPayload?: string;
}

export interface FulfillPayuOrderResult {
  ok: boolean;
  duplicate?: boolean;
  alreadyCompleted?: boolean;
  orderNumber?: string;
  statusCode: number;
  message?: string;
}

function normalizePayuMethodLabel(raw?: string | null): string {
  const upper = String(raw || "").trim().toUpperCase();
  if (upper === "UPI") return "UPI";
  if (upper === "NB" || upper === "NETBANKING") return "NETBANKING";
  if (upper === "CC" || upper === "DC" || upper === "CARD") return "CARD";
  return "UPI";
}

export async function finalizePayuOrderPayment(
  input: FulfillPayuOrderInput
): Promise<FulfillPayuOrderResult> {
  const whereClause = input.orderId
    ? { id: input.orderId }
    : input.orderNumber
      ? {
          OR: [
            { payment: { is: { transactionId: input.txnid } } },
            { orderNumber: input.orderNumber },
          ],
        }
      : {
          OR: [
            { payment: { is: { transactionId: input.txnid } } },
            { payment: { is: { rawResponse: { contains: input.txnid } } } },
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
    return { ok: false, statusCode: 404, message: "Order not found for transaction." };
  }

  // Ensure incoming txnid matches what was issued on this order if present
  if (
    existingOrder.payment?.transactionId &&
    existingOrder.payment.transactionId !== input.txnid &&
    existingOrder.payment.status !== "COMPLETED"
  ) {
    return { ok: false, statusCode: 400, message: "Transaction ID mismatch." };
  }

  if (typeof input.paidAmountInr === "number") {
    if (
      !Number.isFinite(input.paidAmountInr) ||
      Math.abs(input.paidAmountInr - existingOrder.total) > 0.01
    ) {
      return { ok: false, statusCode: 400, message: "Paid amount mismatch." };
    }
  }

  // If already completed, record webhook event idempotently without re-processing stock/coupons/email
  if (existingOrder.payment?.status === "COMPLETED") {
    if (input.eventId) {
      try {
        await prisma.webhookEvent.create({
          data: {
            eventId: input.eventId,
            source: "payu",
            eventType: `payu.${input.source}`,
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

  const eventKey = input.eventId || `payu_${input.source}_${input.txnid}`;

  try {
    await prisma.$transaction(
      async (tx) => {
        if (input.eventId) {
          await tx.webhookEvent.create({
            data: {
              eventId: eventKey,
              source: "payu",
              eventType: `payu.${input.source}`,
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
          txnid: input.txnid,
          mihpayid: input.mihpayid || null,
          mode: input.mode || null,
          source: input.source,
        });

        if (existingOrder.payment) {
          await tx.payment.update({
            where: { id: existingOrder.payment.id },
            data: {
              paymentProvider: "payu",
              status: "COMPLETED",
              transactionId: input.mihpayid || input.txnid,
              paymentMethod: input.mode
                ? normalizePayuMethodLabel(input.mode)
                : existingOrder.payment.paymentMethod,
              rawResponse: rawRecord,
            },
          });
        } else {
          await tx.payment.create({
            data: {
              orderId: existingOrder.id,
              paymentProvider: "payu",
              transactionId: input.mihpayid || input.txnid,
              status: "COMPLETED",
              amount: existingOrder.total,
              currency: "INR",
              paymentMethod: normalizePayuMethodLabel(input.mode),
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
                  reason: `PayU Payment #${existingOrder.orderNumber}`,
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
                      reason: `Custom PayU Order #${existingOrder.orderNumber}`,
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
              message: "Payment received via PayU. Your order is queued for preparation.",
              type: "ORDER",
              link: `/track-order?order=${encodeURIComponent(existingOrder.orderNumber)}`,
            },
          });
        }

        await tx.orderEvent.create({
          data: {
            orderId: existingOrder.id,
            status: "PROCESSING",
            note: `PayU payment confirmed (txnid: ${input.txnid}${
              input.mihpayid ? `, mihpayid: ${input.mihpayid}` : ""
            }) via ${input.source}.`,
            actor: input.source === "webhook" ? "payu-webhook" : "payu-success",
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
    console.error(`[payu-${input.source}] Order fulfillment error:`, txErr);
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
      provider: "payu",
      txnid: input.txnid,
      mihpayid: input.mihpayid || null,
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

export async function recordPayuPaymentAttemptFailure(params: {
  orderNumber?: string;
  orderId?: string;
  txnid?: string;
  reason: string;
  status: "FAILED" | "CANCELLED";
  rawPayload?: string;
}) {
  const existingOrder = await prisma.order.findFirst({
    where: params.orderId
      ? { id: params.orderId }
      : params.txnid
        ? { payment: { is: { transactionId: params.txnid } } }
        : params.orderNumber
          ? { orderNumber: params.orderNumber }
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
            ? `Customer cancelled PayU checkout (${params.reason}).`
            : `PayU payment failed (${params.reason}).`,
        actor: "payu",
        actorType: "SYSTEM",
      },
    }),
  ]);
}

async function findOrderByPayuRefs(refs: {
  orderNumber?: string;
  txnid?: string;
  mihpayid?: string;
}) {
  const orConditions: any[] = [];
  if (refs.mihpayid) {
    orConditions.push({ payment: { is: { transactionId: refs.mihpayid } } });
    orConditions.push({ payment: { is: { rawResponse: { contains: refs.mihpayid } } } });
  }
  if (refs.txnid) {
    orConditions.push({ payment: { is: { transactionId: refs.txnid } } });
    orConditions.push({ payment: { is: { rawResponse: { contains: refs.txnid } } } });
  }
  if (refs.orderNumber) {
    orConditions.push({ orderNumber: refs.orderNumber });
  }
  if (orConditions.length === 0) return null;
  return prisma.order.findFirst({
    where: { OR: orConditions },
    include: { payment: true },
  });
}

export async function recordPayuRefundEvent(params: {
  txnid?: string;
  mihpayid?: string;
  orderNumber?: string;
  requestId?: string;
  refundAmountInr: number;
  refundStatus: string;
  bankRefNum?: string;
  refundMode?: string;
  remark?: string;
  rawPayload?: string;
}): Promise<{ ok: boolean; duplicate?: boolean; statusCode: number; orderNumber?: string; message?: string }> {
  const existingOrder = await findOrderByPayuRefs({
    txnid: params.txnid,
    mihpayid: params.mihpayid,
    orderNumber: params.orderNumber,
  });
  if (!existingOrder) {
    return { ok: false, statusCode: 404, message: "Order not found for refund webhook." };
  }

  const normalizedStatus = params.refundStatus.trim().toLowerCase();
  const refId = params.requestId || params.mihpayid || params.txnid || existingOrder.id;
  const eventKey = `payu_refund_${refId}_${normalizedStatus}`;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          eventId: eventKey,
          source: "payu",
          eventType: `payu.refund.${normalizedStatus}`,
          payload: params.rawPayload ?? null,
          processed: true,
        },
      });

      const isSuccess = normalizedStatus === "success";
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
        `PayU Refund ${isSuccess ? "succeeded" : `status: ${normalizedStatus}`}`,
        `Amount: ₹${params.refundAmountInr.toFixed(2)}`,
        params.requestId ? `Ref: ${params.requestId}` : "",
        params.bankRefNum ? `ARN/Bank Ref: ${params.bankRefNum}` : "",
        params.refundMode ? `Mode: ${params.refundMode}` : "",
        params.remark ? `Remark: ${params.remark}` : "",
      ].filter(Boolean);

      await tx.orderEvent.create({
        data: {
          orderId: existingOrder.id,
          status: existingOrder.status,
          note: detailParts.join(" · "),
          actor: "payu-webhook",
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
      event: "payu_refund",
      requestId: params.requestId || null,
      refundAmountInr: params.refundAmountInr,
      refundStatus: normalizedStatus,
    },
  }).catch(() => {});

  return { ok: true, statusCode: 200, orderNumber: existingOrder.orderNumber };
}

export async function recordPayuDisputeEvent(params: {
  mihpayid: string;
  cbId: string;
  cbStatus: string;
  cbAmount?: number;
  cbType?: string;
  reasonCode?: string;
  dueDate?: string;
  rawPayload?: string;
}): Promise<{ ok: boolean; duplicate?: boolean; statusCode: number; orderNumber?: string; message?: string }> {
  const existingOrder = await findOrderByPayuRefs({ mihpayid: params.mihpayid });
  if (!existingOrder) {
    return { ok: false, statusCode: 404, message: "Order not found for dispute webhook." };
  }

  const eventKey = `payu_dispute_${params.cbId}_${params.cbStatus.trim().toLowerCase().replace(/\s+/g, "_")}`;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          eventId: eventKey,
          source: "payu",
          eventType: "payu.dispute",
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
        `PayU Dispute/Chargeback (${params.cbId})`,
        `Status: ${params.cbStatus}`,
        typeof params.cbAmount === "number" && Number.isFinite(params.cbAmount)
          ? `Amount: ₹${params.cbAmount.toFixed(2)}`
          : "",
        params.cbType ? `Type: ${params.cbType}` : "",
        params.reasonCode ? `Reason: ${params.reasonCode}` : "",
        params.dueDate ? `Due Date: ${params.dueDate}` : "",
      ].filter(Boolean);

      await tx.orderEvent.create({
        data: {
          orderId: existingOrder.id,
          status: holdEligible ? "ON_HOLD" : existingOrder.status,
          note: detailParts.join(" · "),
          actor: "payu-webhook",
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
      event: "payu_dispute",
      cbId: params.cbId,
      cbStatus: params.cbStatus,
      cbAmount: params.cbAmount ?? null,
    },
  }).catch(() => {});

  return { ok: true, statusCode: 200, orderNumber: existingOrder.orderNumber };
}
