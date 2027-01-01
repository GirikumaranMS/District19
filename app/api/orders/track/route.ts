import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { getActiveAdminSession, hasAdminRole } from "@/lib/auth/admin-auth";
import { normalizePhoneDigits } from "@/lib/auth/claim-guest-orders";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkEndpointRateLimit(`track-order:ip:${ip}`, 20, 10);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Too many tracking requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("order")?.trim();
  const contact = searchParams.get("contact")?.trim() || searchParams.get("email")?.trim() || searchParams.get("phone")?.trim();

  if (!orderNumber) {
    return NextResponse.json({ message: "Order number is required" }, { status: 400 });
  }

  try {
    const order = await prisma.order.findFirst({
      where: { orderNumber: { equals: orderNumber, mode: "insensitive" } },
      include: {
        shipment: true,
        payment: { select: { status: true, paymentMethod: true, amount: true } },
        events: { orderBy: { createdAt: "desc" } },
        items: {
          select: {
            id: true,
            productName: true,
            color: true,
            size: true,
            gsm: true,
            weightLabel: true,
            quantity: true,
            total: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found. Check your order number." }, { status: 404 });
    }

    const activeAdmin = await getActiveAdminSession(req);
    const activeUser = await getActiveSessionUser(req);
    const isAdmin = Boolean(activeAdmin.user && hasAdminRole(activeAdmin.user.role, "ADMIN"));
    const isOwner =
      activeUser &&
      (order.userId === activeUser.id ||
        order.guestEmail?.toLowerCase() === activeUser.email.toLowerCase());

    let matchesContact = false;
    if (contact) {
      const cleanEmail = contact.toLowerCase();
      const contactPhone = normalizePhoneDigits(contact);
      const orderPhone = normalizePhoneDigits(order.guestPhone);
      if (order.guestEmail?.toLowerCase() === cleanEmail) matchesContact = true;
      if (contactPhone.length === 10 && orderPhone.length === 10 && contactPhone === orderPhone) {
        matchesContact = true;
      }
    }

    if (!isAdmin && !isOwner && !matchesContact) {
      return NextResponse.json(
        {
          message:
            "Enter the email address or 10-digit phone number used at checkout to verify tracking.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      tracking: {
        orderNumber: order.orderNumber,
        status: order.status,
        total: order.total,
        createdAt: order.createdAt,
        estimatedDelivery: order.estimatedDelivery,
        carrier: order.carrier,
        trackingCode: order.shipment?.trackingCode || order.trackingNumber || null,
        shipmentStatus: order.shipment?.status || "LABEL_CREATED",
        paymentStatus: order.payment?.status || "PENDING",
        paymentMethod: order.payment?.paymentMethod || "UPI",
        items: order.items,
        events: order.events.map((e) => ({
          id: e.id,
          status: e.status,
          note: e.note,
          createdAt: e.createdAt,
        })),
      },
    });
  } catch (error) {
    console.error("Track order error:", error);
    return NextResponse.json({ message: "Failed to look up order" }, { status: 500 });
  }
}
