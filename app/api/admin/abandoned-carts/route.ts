import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const cutoff = new Date(Date.now() - 30 * 60 * 1000);
    const carts = await prisma.cart.findMany({
      where: {
        updatedAt: { lt: cutoff },
        items: { some: {} },
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: { select: { id: true, productName: true, quantity: true, price: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const abandonedCarts = carts.map((c) => {
      const total = c.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const summary = c.items
        .map((i) => `${i.productName || "Item"} × ${i.quantity}`)
        .join(", ");
      return {
        id: c.id,
        customerName: c.user?.name || c.user?.email || "Guest Cart",
        phone: c.user?.phone || c.user?.email || "—",
        itemsSummary: summary,
        total,
        abandonedAt: c.updatedAt.toISOString(),
        recoveryCode: "WELCOME10",
      };
    });

    return NextResponse.json({ success: true, abandonedCarts });
  } catch (error) {
    console.error("Failed to fetch abandoned carts:", error);
    return NextResponse.json({ message: "Failed to fetch abandoned carts" }, { status: 500 });
  }
}
