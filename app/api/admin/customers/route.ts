import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { normalizePhoneDigits } from "@/lib/auth/claim-guest-orders";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await requireAdminOnly(req);
    if (auth.errorResponse) return auth.errorResponse;

    const [registeredUsers, guestOrders] = await Promise.all([
      prisma.user.findMany({
        where: { role: "CUSTOMER" },
        orderBy: { createdAt: "desc" },
        include: {
          orders: { select: { id: true, total: true, createdAt: true }, orderBy: { createdAt: "desc" } },
          addresses: true,
        },
      }),
      prisma.order.findMany({
        where: { userId: null },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          guestName: true,
          guestEmail: true,
          guestPhone: true,
          total: true,
          createdAt: true,
        },
      }),
    ]);

    const registeredFormatted = registeredUsers.map((c) => {
      const totalSpent = c.orders.reduce((sum, o) => sum + (o.total || 0), 0);
      return {
        id: c.id,
        customerType: "REGISTERED" as const,
        name: c.name,
        email: c.email,
        phone: c.phone || "N/A",
        role: c.role,
        avatar: c.avatar,
        orderCount: c.orders.length,
        totalSpent,
        lastLoginAt: c.lastLoginAt || c.lastActiveAt || null,
        lastLoginMethod: c.lastLoginMethod || "password",
        createdAt: c.createdAt,
        lastOrderDate: c.orders[0]?.createdAt || null,
        defaultAddress: c.addresses.find((a) => a.isDefault) || c.addresses[0] || null,
      };
    });

    // Aggregate guest customers by normalized phone or email
    const guestMap = new Map<
      string,
      {
        id: string;
        customerType: "GUEST";
        name: string;
        email: string;
        phone: string;
        orderCount: number;
        totalSpent: number;
        lastLoginAt: null;
        createdAt: Date;
        lastOrderDate: Date;
      }
    >();

    for (const o of guestOrders) {
      const phoneKey = normalizePhoneDigits(o.guestPhone);
      const emailKey = (o.guestEmail || "").toLowerCase().trim();
      const key = phoneKey || emailKey || o.id;
      const existing = guestMap.get(key);
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += o.total || 0;
        if (o.createdAt > existing.lastOrderDate) existing.lastOrderDate = o.createdAt;
        if (o.createdAt < existing.createdAt) existing.createdAt = o.createdAt;
      } else {
        guestMap.set(key, {
          id: `guest-${key}`,
          customerType: "GUEST",
          name: o.guestName || "Guest Customer",
          email: o.guestEmail || "N/A",
          phone: o.guestPhone || "N/A",
          orderCount: 1,
          totalSpent: o.total || 0,
          lastLoginAt: null,
          createdAt: o.createdAt,
          lastOrderDate: o.createdAt,
        });
      }
    }

    const customers = [...registeredFormatted, ...Array.from(guestMap.values())].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({ customers });
  } catch (error) {
    console.error("Failed to fetch customers:", error);
    return NextResponse.json({ message: "Failed to fetch customers" }, { status: 500 });
  }
}
