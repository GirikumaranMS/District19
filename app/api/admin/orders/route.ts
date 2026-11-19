import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireStaff } from "@/lib/auth/guards";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await requireStaff(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const status = searchParams.get("status");

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { guestName: { contains: search } },
        { guestEmail: { contains: search } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        payment: true,
        shipment: true,
        events: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ orders });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const auth = await requireStaff(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { orderId, status, trackingNumber, carrier, notes } = await req.json();

    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { shipment: true },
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
        },
        include: {
          items: true,
          payment: true,
          shipment: true,
          events: { orderBy: { createdAt: "desc" } },
        },
      });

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
      if (status && status !== existingOrder.status) {
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            status,
            note: notes || `Status updated to ${status} by staff operator.`,
            actor: auth.user.email,
            actorType: "STAFF",
          },
        });
      }

      return order;
    });

    // Record AuditLog
    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "STATUS_CHANGE",
      entity: "Order",
      entityId: orderId,
      beforeState: { status: existingOrder.status },
      afterState: { status: updated.status, trackingNumber, carrier },
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to update order" }, { status: 500 });
  }
}
