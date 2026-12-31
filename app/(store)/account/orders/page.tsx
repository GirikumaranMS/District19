import React from "react";
import prisma from "@/lib/db/prisma";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncClerkUserToPrisma } from "@/lib/auth/clerk";
import { AccountOrdersClient } from "@/components/account/AccountOrdersClient";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  let userId: string | null = null;
  try {
    const clerkUser = await syncClerkUserToPrisma().catch(() => null);
    if (clerkUser) {
      userId = clerkUser.id;
    } else {
      const legacyUser = await getActiveSessionUser();
      userId = legacyUser?.id ?? null;
    }
  } catch {
    userId = null;
  }

  const orders = userId
    ? await prisma.order.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          payment: true,
          shipment: true,
        },
      })
    : [];

  return <AccountOrdersClient initialOrders={JSON.parse(JSON.stringify(orders))} />;
}
