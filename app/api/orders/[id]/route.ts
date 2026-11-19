import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { verifyToken, isStaffOrAbove } from "@/lib/auth/jwt";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { orderNumber: id }],
      },
      include: {
        items: true,
        payment: true,
        shipment: true,
      },
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    // IDOR Protection: Extract session token if present
    const cookieHeader = req.headers.get("cookie") || "";
    const cookieMatch = cookieHeader.match(/d19_token=([^;]+)/);
    const token = cookieMatch ? decodeURIComponent(cookieMatch[1]) : req.headers.get("authorization")?.replace("Bearer ", "");
    const session = token ? verifyToken(token) : null;

    // 1. Staff and above can view any order
    if (session && isStaffOrAbove(session.role)) {
      return NextResponse.json({ order });
    }

    // 2. Authenticated customer can view ONLY their own orders
    if (session && session.userId) {
      if (order.userId === session.userId || order.guestEmail?.toLowerCase() === session.email?.toLowerCase()) {
        return NextResponse.json({ order });
      }
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to view this customer order.", code: "IDOR_FORBIDDEN" },
        { status: 403 }
      );
    }

    // 3. Guest lookup: requires matching email or phone parameter as proof of ownership
    const url = new URL(req.url);
    const verifyEmail = url.searchParams.get("email")?.toLowerCase().trim();
    const verifyPhone = url.searchParams.get("phone")?.replace(/[^0-9]/g, "");

    const matchesEmail = verifyEmail && order.guestEmail?.toLowerCase() === verifyEmail;
    const matchesPhone = verifyPhone && order.guestPhone?.replace(/[^0-9]/g, "").includes(verifyPhone);

    if (matchesEmail || matchesPhone) {
      return NextResponse.json({ order });
    }

    return NextResponse.json(
      {
        error: "Forbidden: Authentication or guest verification parameter required to view this order.",
        code: "IDOR_FORBIDDEN",
      },
      { status: 403 }
    );
  } catch (error: any) {
    console.error("Error fetching order:", error);
    return NextResponse.json({ message: "Failed to fetch order" }, { status: 500 });
  }
}
