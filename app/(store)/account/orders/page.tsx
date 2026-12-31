import React from "react";
import prisma from "@/lib/db/prisma";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { AccountOrdersClient } from "@/components/account/AccountOrdersClient";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  let userId: string | null = null;
  let initialError = "";
  let orders: any[] = [];

  try {
    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    if (supabaseUser) {
      userId = supabaseUser.id;
    } else {
      const legacyUser = await getActiveSessionUser().catch(() => null);
      userId = legacyUser?.id ?? null;
    }

    if (userId) {
      const rows = await prisma.order.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          payment: true,
          shipment: true,
        },
      });
      orders = JSON.parse(JSON.stringify(rows));
    }
  } catch (err) {
    console.error("[account/orders] Failed to load orders:", err);
    initialError = "Could not load your orders right now. Please tap Retry below.";
  }

  return <AccountOrdersClient initialOrders={orders} initialError={initialError} />;
}
