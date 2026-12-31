"use server";

import prisma from "@/lib/db/prisma";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { verifyAndPriceLineItem, loadPrintPricing } from "@/lib/db/pricing-server";

export interface CartInventoryCheckResult {
  valid: boolean;
  issues: Array<{
    productName: string;
    requested: number;
    available: number;
    reason: string;
  }>;
  verifiedSubtotal: number;
}

/**
 * Validates cart line items against live PostgreSQL inventory & server pricing.
 */
export async function checkCartInventoryAction(
  items: Array<{
    productId?: string | null;
    variantId?: string | null;
    color?: string;
    size?: string;
    quantity: number;
    isCustom?: boolean;
    customDesign?: any;
  }>
): Promise<CartInventoryCheckResult> {
  if (!Array.isArray(items) || items.length === 0) {
    return { valid: false, issues: [{ productName: "Cart", requested: 0, available: 0, reason: "Cart is empty" }], verifiedSubtotal: 0 };
  }

  let printPricingCache = await loadPrintPricing();
  const issues: CartInventoryCheckResult["issues"] = [];
  let verifiedSubtotal = 0;

  for (const item of items) {
    const res = await verifyAndPriceLineItem(item, printPricingCache);
    printPricingCache = res.printPricing;
    if (!res.item || res.error) {
      issues.push({
        productName: item.productId || "Item",
        requested: item.quantity,
        available: 0,
        reason: res.error || "Item unavailable or out of stock",
      });
      continue;
    }

    verifiedSubtotal += res.item.total;
  }

  return {
    valid: issues.length === 0,
    issues,
    verifiedSubtotal,
  };
}

/**
 * Clears the signed-in user's PostgreSQL Cart row after checkout completion.
 */
export async function clearUserCartAction(): Promise<{ cleared: boolean }> {
  const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
  const user = supabaseUser ?? (await getActiveSessionUser());
  if (!user) return { cleared: false };

  const cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (!cart) return { cleared: true };

  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  return { cleared: true };
}
