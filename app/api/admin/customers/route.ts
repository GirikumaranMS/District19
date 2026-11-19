import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireManager } from "@/lib/auth/guards";

export async function GET(req: Request) {
  try {
    const auth = await requireManager(req);
    if (auth.errorResponse) return auth.errorResponse;
    const customers = await prisma.user.findMany({
      where: { role: "CUSTOMER" },
      orderBy: { createdAt: "desc" },
      include: {
        orders: { select: { id: true, total: true, createdAt: true } },
        addresses: true,
      },
    });

    const formatted = customers.map((c) => {
      const totalSpent = c.orders.reduce((sum, o) => sum + (o.total || 0), 0);
      return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone || "N/A",
        role: c.role,
        avatar: c.avatar,
        orderCount: c.orders.length,
        totalSpent,
        createdAt: c.createdAt,
        lastOrderDate: c.orders[0]?.createdAt || null,
        defaultAddress: c.addresses.find((a) => a.isDefault) || c.addresses[0] || null,
      };
    });

    return NextResponse.json({ customers: formatted });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch customers" }, { status: 500 });
  }
}
