import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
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
      },
    });

    return NextResponse.json({ orders });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { orderId, status, trackingNumber, carrier } = await req.json();

    const updated = await prisma.order.update({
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
      },
    });

    // Update shipment status if exists
    if (updated.shipment && status) {
      let shipStatus = "LABEL_CREATED";
      if (status === "SHIPPED") shipStatus = "IN_TRANSIT";
      if (status === "OUT_FOR_DELIVERY") shipStatus = "OUT_FOR_DELIVERY";
      if (status === "DELIVERED") shipStatus = "DELIVERED";

      await prisma.shipment.update({
        where: { orderId: updated.id },
        data: {
          status: shipStatus,
          trackingCode: trackingNumber || updated.shipment.trackingCode,
          shippedAt: status === "SHIPPED" ? new Date() : undefined,
          deliveredAt: status === "DELIVERED" ? new Date() : undefined,
        },
      });
    }

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || "Failed to update order" }, { status: 500 });
  }
}
