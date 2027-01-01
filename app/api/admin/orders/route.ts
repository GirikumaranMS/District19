import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import {
  buildOrderCancelledOrRefundEmail,
  buildOrderStatusEmail,
} from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";

export const dynamic = "force-dynamic";

const ALLOWED_ORDER_STATUSES = [
  "PENDING",
  "PROCESSING",
  "CONFIRMED",
  "DESIGN_REVIEW",
  "PRINTING",
  "QUALITY_CHECK",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
  "ON_HOLD",
] as const;

const ALLOWED_PAYMENT_STATUSES = ["PENDING", "COMPLETED", "FAILED", "REFUNDED"] as const;

const updateAdminOrderSchema = z.object({
  orderId: z.string().min(1, "orderId is required"),
  status: z.enum(ALLOWED_ORDER_STATUSES).optional(),
  paymentStatus: z.enum(ALLOWED_PAYMENT_STATUSES).optional().nullable(),
  trackingNumber: z.string().trim().max(100).optional().nullable(),
  carrier: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

// Fulfillment statuses permissible for STAFF role
const STAFF_ALLOWED_FULFILLMENT_STATUSES = [
  "PROCESSING",
  "CONFIRMED",
  "DESIGN_REVIEW",
  "PRINTING",
  "QUALITY_CHECK",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

// Statuses strictly requiring MANAGER or SUPER_ADMIN role
const MANAGER_ONLY_STATUSES = ["CANCELLED", "REFUNDED", "ON_HOLD"];

export async function GET(req: Request) {
  try {
    const auth = await requireAdminOnly(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const status = searchParams.get("status");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "100", 10) || 100));

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { guestName: { contains: search, mode: "insensitive" } },
        { guestEmail: { contains: search, mode: "insensitive" } },
        { guestPhone: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { id: true, name: true, email: true, lastLoginMethod: true } },
          items: true,
          payment: true,
          shipment: true,
          events: { orderBy: { createdAt: "desc" } },
        },
      }),
    ]);

    return NextResponse.json({ orders, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireAdminOnly(req);
    if (auth.errorResponse) return auth.errorResponse;
    const currentUser = auth.user;

    const parsed = updateAdminOrderSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid order update payload" },
        { status: 400 }
      );
    }

    const { orderId, status, paymentStatus, trackingNumber, carrier, notes } = parsed.data;

    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { shipment: true, payment: true, items: true, user: { select: { email: true, name: true } } },
    });

    if (!existingOrder) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: orderId },
        data: {
          status: status || undefined,
          trackingNumber: trackingNumber || undefined,
          carrier: carrier || undefined,
          ...(status === "CANCELLED" && existingOrder.status !== "CANCELLED"
            ? { cancelReason: notes || "Cancelled by administrator" }
            : {}),
        },
        include: {
          items: true,
          payment: true,
          shipment: true,
          events: { orderBy: { createdAt: "desc" } },
        },
      });

      // Restore variant & blank stock when transitioning to CANCELLED from an active state
      if (status === "CANCELLED" && existingOrder.status !== "CANCELLED") {
        for (const it of existingOrder.items) {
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
                  referenceId: existingOrder.id,
                  itemType: "READY_PRODUCT",
                  itemId: it.variantId,
                  itemName: `${it.productName} (${it.size})`,
                  type: "RESTOCK_CANCEL",
                  quantity: it.quantity,
                  previousStock: v.stock,
                  newStock: v.stock + it.quantity,
                  reason: `Order #${existingOrder.orderNumber} cancelled`,
                  adminUserId: currentUser.adminUserId,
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
                  referenceId: existingOrder.id,
                  itemType: "BLANK",
                  itemId: blank.id,
                  itemName: `${blank.garmentName} · ${blank.colorName} · ${blank.size} (${blank.gsm} GSM)`,
                  type: "RESTOCK_CANCEL",
                  quantity: it.quantity,
                  previousStock: blank.available,
                  newStock: blank.available + it.quantity,
                  reason: `Order #${existingOrder.orderNumber} cancelled`,
                  adminUserId: currentUser.adminUserId,
                },
              });
            }
          }
        }
      }

      // Update payment status if authorized
      if (paymentStatus && order.payment) {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: { status: paymentStatus },
        });
      }

      // Update or create shipment
      if (order.shipment && status) {
        let shipStatus = "LABEL_CREATED";
        if (status === "SHIPPED") shipStatus = "IN_TRANSIT";
        if (status === "OUT_FOR_DELIVERY") shipStatus = "OUT_FOR_DELIVERY";
        if (status === "DELIVERED") shipStatus = "DELIVERED";

        await tx.shipment.update({
          where: { orderId: order.id },
          data: {
            status: shipStatus,
            trackingCode: trackingNumber || order.shipment.trackingCode,
            shippedAt: status === "SHIPPED" ? new Date() : undefined,
            deliveredAt: status === "DELIVERED" ? new Date() : undefined,
          },
        });
      }

      // Record OrderEvent
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          status: status || order.status,
          note: notes || (trackingNumber ? `Tracking added: ${trackingNumber} (${carrier || "Standard"})` : "Status updated by admin"),
          actor: currentUser.name || currentUser.email,
          actorType: currentUser.role,
        },
      });

      if (existingOrder.userId && status && status !== existingOrder.status) {
        await tx.notification.create({
          data: {
            userId: existingOrder.userId,
            title: `Order #${existingOrder.orderNumber} ${status.replace(/_/g, " ")}`,
            message: trackingNumber
              ? `Tracking updated (${trackingNumber}).`
              : `Your order status is now ${status.replace(/_/g, " ")}.`,
            type: "ORDER",
            link: `/track-order?order=${encodeURIComponent(existingOrder.orderNumber)}`,
          },
        });
      }

      return order;
    });

    const recipientEmail = existingOrder.user?.email || existingOrder.guestEmail;
    if (recipientEmail && status && status !== existingOrder.status) {
      if (["PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(status)) {
        const rendered = buildOrderStatusEmail({
          orderNumber: existingOrder.orderNumber,
          customerName: existingOrder.user?.name || existingOrder.guestName || "Customer",
          status,
          trackingNumber: trackingNumber || existingOrder.shipment?.trackingCode || existingOrder.trackingNumber,
          courierName: carrier || existingOrder.carrier,
          note: notes || null,
        });
        await enqueueEmail({
          idempotencyKey: `order-status:${existingOrder.id}:${status}`,
          type: "ORDER_STATUS",
          category: "ORDER",
          priority: EMAIL_PRIORITY.TRANSACTIONAL,
          recipient: recipientEmail,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          payloadMeta: { orderNumber: existingOrder.orderNumber, status },
          relatedEntity: "Order",
          relatedEntityId: existingOrder.id,
        }).catch(() => {});
      } else if (status === "CANCELLED" || status === "REFUNDED") {
        const wasPaid =
          existingOrder.payment?.status === "COMPLETED" ||
          existingOrder.payment?.status === "REFUNDED" ||
          paymentStatus === "REFUNDED";
        const isRefundCompleted = status === "REFUNDED" || paymentStatus === "REFUNDED";
        const rendered = buildOrderCancelledOrRefundEmail({
          orderNumber: existingOrder.orderNumber,
          items: existingOrder.items,
          refundAmount: wasPaid ? existingOrder.total : 0,
          refundMethod: existingOrder.payment?.paymentMethod || "Original payment method",
          refundStatus: isRefundCompleted ? "Completed" : wasPaid ? "Initiated" : "Not charged",
          isRefundCompletionNotice: status === "REFUNDED",
        });
        await enqueueEmail({
          idempotencyKey:
            status === "REFUNDED"
              ? `refund-completed:${existingOrder.id}:admin`
              : `order-cancelled:${existingOrder.id}`,
          type: status === "REFUNDED" ? "REFUND_COMPLETED" : "ORDER_CANCELLED",
          category: "ORDER",
          priority: EMAIL_PRIORITY.TRANSACTIONAL,
          recipient: recipientEmail,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          payloadMeta: { orderNumber: existingOrder.orderNumber, status },
          relatedEntity: "Order",
          relatedEntityId: existingOrder.id,
        }).catch(() => {});
      }
    } else if (
      recipientEmail &&
      paymentStatus === "REFUNDED" &&
      existingOrder.payment?.status !== "REFUNDED"
    ) {
      const rendered = buildOrderCancelledOrRefundEmail({
        orderNumber: existingOrder.orderNumber,
        items: existingOrder.items,
        refundAmount: existingOrder.total,
        refundMethod: existingOrder.payment?.paymentMethod || "Original payment method",
        refundStatus: "Completed",
        isRefundCompletionNotice: true,
      });
      await enqueueEmail({
        idempotencyKey: `refund-completed:${existingOrder.id}:admin`,
        type: "REFUND_COMPLETED",
        category: "ORDER",
        priority: EMAIL_PRIORITY.TRANSACTIONAL,
        recipient: recipientEmail,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        payloadMeta: { orderNumber: existingOrder.orderNumber, paymentStatus: "REFUNDED" },
        relatedEntity: "Order",
        relatedEntityId: existingOrder.id,
      }).catch(() => {});
    }

    // Audit log
    await createAuditLog({
      adminActorId: currentUser.adminUserId,
      actorEmail: currentUser.email,
      actorRole: currentUser.role,
      action: "UPDATE",
      entity: "Order",
      entityId: updated.id,
      beforeState: {
        status: existingOrder.status,
        paymentStatus: existingOrder.payment?.status,
        trackingNumber: existingOrder.trackingNumber,
      },
      afterState: {
        status: updated.status,
        paymentStatus: paymentStatus || existingOrder.payment?.status,
        trackingNumber: updated.trackingNumber,
      },
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("Order update error:", error);
    return NextResponse.json({ message: "Failed to update order" }, { status: 500 });
  }
}
