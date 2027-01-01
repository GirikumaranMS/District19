import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getActiveAdminSession, hasAdminRole } from "@/lib/auth/admin-auth";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { normalizePhoneDigits } from "@/lib/auth/claim-guest-orders";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const ip = getClientIp(req);
    const rate = await checkEndpointRateLimit(`order-by-id:ip:${ip}`, 30, 10);
    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many order lookup attempts. Please wait." },
        { status: 429 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { orderNumber: id }],
      },
      include: {
        items: true,
        payment: true,
        shipment: true,
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const activeAdmin = await getActiveAdminSession(req);
    if (activeAdmin.user && hasAdminRole(activeAdmin.user.role, "ADMIN")) {
      return NextResponse.json({ order });
    }

    const activeUser = await getActiveSessionUser(req);

    // 2. Authenticated customer can view ONLY their own orders
    if (activeUser) {
      if (
        order.userId === activeUser.id ||
        order.guestEmail?.toLowerCase() === activeUser.email.toLowerCase()
      ) {
        return NextResponse.json({ order });
      }
      return NextResponse.json(
        {
          error: "Forbidden: You do not have permission to view this customer order.",
          code: "IDOR_FORBIDDEN",
        },
        { status: 403 }
      );
    }

    // 3. Guest lookup: requires exact matching email or exact 10-digit normalized phone
    const url = new URL(req.url);
    const verifyEmail = url.searchParams.get("email")?.toLowerCase().trim();
    const verifyPhoneDigits = normalizePhoneDigits(url.searchParams.get("phone"));
    const orderPhoneDigits = normalizePhoneDigits(order.guestPhone);

    const matchesEmail = Boolean(verifyEmail && order.guestEmail?.toLowerCase() === verifyEmail);
    const matchesPhone = Boolean(
      verifyPhoneDigits.length === 10 &&
        orderPhoneDigits.length === 10 &&
        orderPhoneDigits === verifyPhoneDigits
    );

    if (matchesEmail || matchesPhone) {
      return NextResponse.json({ order });
    }

    return NextResponse.json(
      {
        error:
          "Forbidden: Authentication or guest verification parameter required to view this order.",
        code: "IDOR_FORBIDDEN",
      },
      { status: 403 }
    );
  } catch (error) {
    console.error("Error fetching order:", error);
    return NextResponse.json({ message: "Failed to fetch order" }, { status: 500 });
  }
}
