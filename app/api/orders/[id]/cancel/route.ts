import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/guards";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { buildOrderCancelledOrRefundEmail } from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";
import { invalidateProductCache } from "@/lib/cache/redis";

const CANCELLABLE_STATUSES = new Set(["PENDING", "PROCESSING", "CONFIRMED"]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAuth(req, "CUSTOMER");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => ({}));
  const reason =
    typeof body?.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 300)
      : "Cancelled by customer before production";

  try {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: params.id }, { orderNumber: params.id }] },
      include: { items: true, payment: true },
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    if (
      order.userId !== auth.user.userId &&
      order.guestEmail?.toLowerCase() !== auth.user.email.toLowerCase()
    ) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (!CANCELLABLE_STATUSES.has(order.status)) {
      return NextResponse.json(
        {
          message: `Order cannot be cancelled in '${order.status}' stage. Contact support for help.`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED", cancelReason: reason },
      });

      for (const it of order.items) {
        if (it.variantId) {
          const v = await tx.productVariant.findUnique({
            where: { id: it.variantId },
            select: { stock: true },
          });
          if (v) {
            await tx.productVariant.update({
              where: { id: it.variantId },
              data: { stock: { increment: it.quantity } },
            });
            await tx.stockMovement.create({
              data: {
                referenceId: order.id,
                itemType: "READY_PRODUCT",
                itemId: it.variantId,
                itemName: `${it.productName} (${it.size})`,
                type: "RESTOCK_CANCEL",
                quantity: it.quantity,
                previousStock: v.stock,
                newStock: v.stock + it.quantity,
                reason: `Customer cancelled #${order.orderNumber}`,
                userId: auth.user.userId,
              },
            });
          }
        } else if (it.garmentSlug && it.gsm) {
          const blank = await tx.blankStock.findFirst({
            where: {
              garmentSlug: it.garmentSlug,
              size: it.size,
              gsm: it.gsm,
              colorName: { equals: it.color, mode: "insensitive" },
            },
          });
          if (blank) {
            await tx.blankStock.update({
              where: { id: blank.id },
              data: {
                onHand: { increment: it.quantity },
                available: { increment: it.quantity },
              },
            });
            await tx.stockMovement.create({
              data: {
                referenceId: order.id,
                itemType: "BLANK",
                itemId: blank.id,
                itemName: `${blank.garmentName} · ${blank.colorName} · ${blank.size} (${blank.gsm} GSM)`,
                type: "RESTOCK_CANCEL",
                quantity: it.quantity,
                previousStock: blank.available,
                newStock: blank.available + it.quantity,
                reason: `Customer cancelled #${order.orderNumber}`,
                userId: auth.user.userId,
              },
            });
          }
        }
      }

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          status: "CANCELLED",
          note: reason,
          actor: auth.user.email,
          actorType: "CUSTOMER",
        },
      });

      return ord;
    });

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "Order",
      entityId: order.id,
      beforeState: { status: order.status },
      afterState: { status: "CANCELLED", reason },
    });

    await invalidateProductCache().catch(() => {});

    const wasPaid = order.payment?.status === "COMPLETED";
    const cancelEmail = buildOrderCancelledOrRefundEmail({
      orderNumber: order.orderNumber,
      items: order.items,
      refundAmount: wasPaid ? order.total : 0,
      refundMethod: order.payment?.paymentMethod || "Original payment method",
      refundStatus: wasPaid ? "Initiated" : "Not charged",
    });

    await enqueueEmail({
      idempotencyKey: `order-cancelled:${order.id}`,
      type: "ORDER_CANCELLED",
      category: "ORDER",
      priority: EMAIL_PRIORITY.TRANSACTIONAL,
      recipient: auth.user.email,
      subject: cancelEmail.subject,
      html: cancelEmail.html,
      text: cancelEmail.text,
      payloadMeta: { orderNumber: order.orderNumber, reason },
      relatedEntity: "Order",
      relatedEntityId: order.id,
    }).catch(() => {});

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("Order cancellation error:", error);
    return NextResponse.json({ message: "Failed to cancel order" }, { status: 500 });
  }
}
