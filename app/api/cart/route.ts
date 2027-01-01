import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import {
  getOrCreateUserCart,
  mergeItemsIntoUserCart,
  serializeDbCartItem,
} from "@/lib/db/cart-wishlist-serialize";
import { verifyAndPriceLineItem, loadPrintPricing } from "@/lib/db/pricing-server";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

async function resolveCartUser(req: Request) {
  const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
  return supabaseUser ?? (await getActiveSessionUser(req));
}

export async function GET(req: Request) {
  const user = await resolveCartUser(req);
  if (!user) {
    return NextResponse.json(
      { message: "Authentication required" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const [cart, printPricingCache] = await Promise.all([
    getOrCreateUserCart(user.id),
    loadPrintPricing(),
  ]);

  const freshItems = await Promise.all(
    cart.items.map(async (row) => {
      let parsedCustom: any = undefined;
      if (row.customDesignJson) {
        try {
          parsedCustom = JSON.parse(row.customDesignJson);
        } catch {
          parsedCustom = undefined;
        }
      }
      const verified = await verifyAndPriceLineItem(
        {
          productId: row.isCustom
            ? `custom-${parsedCustom?.garmentSlug || "oversized-tee"}`
            : row.productId,
          variantId: row.variantId,
          color: row.color,
          size: row.size,
          quantity: row.quantity,
          imageUrl: row.imageUrl,
          isCustom: row.isCustom,
          customDesign: parsedCustom,
        },
        printPricingCache
      );

      if (
        verified.item &&
        (verified.item.price !== row.price || verified.item.quantity !== row.quantity)
      ) {
        const updated = await prisma.cartItem.update({
          where: { id: row.id },
          data: {
            price: verified.item.price,
            compareAtPrice: verified.item.compareAtPrice,
            quantity: verified.item.quantity,
            gsm: verified.item.gsm,
            priceSnapshotJson: verified.item.priceSnapshotJson,
          },
          include: {
            variant: true,
            product: {
              include: {
                images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
              },
            },
          },
        });
        return serializeDbCartItem(updated);
      }

      return serializeDbCartItem(row);
    })
  );

  return NextResponse.json({ items: freshItems }, { headers: NO_STORE_HEADERS });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await resolveCartUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const body = await req.json();
  const rawItem = body?.item;
  if (!rawItem) {
    return NextResponse.json({ message: "Cart item is required" }, { status: 400 });
  }

  const check = await verifyAndPriceLineItem(rawItem);
  if (check.error) {
    return NextResponse.json({ message: check.error }, { status: 400 });
  }

  const items = await mergeItemsIntoUserCart(user.id, [rawItem], false);
  return NextResponse.json({ items });
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await resolveCartUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const body = await req.json();
  const itemId = String(body?.itemId || "");
  const quantity = Math.floor(Number(body?.quantity) || 0);

  const cart = await getOrCreateUserCart(user.id);
  const existing = cart.items.find((i) => i.id === itemId);
  if (!existing) {
    return NextResponse.json({ message: "Cart item not found" }, { status: 404 });
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: existing.id } });
  } else {
    const maxStock = existing.isCustom ? 50 : existing.variant?.stock ?? 50;
    const clampedQty = Math.min(Math.max(1, quantity), Math.max(1, maxStock));
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: clampedQty },
    });
  }

  const refreshed = await getOrCreateUserCart(user.id);
  return NextResponse.json({ items: refreshed.items.map(serializeDbCartItem) });
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await resolveCartUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get("itemId");

  const cart = await getOrCreateUserCart(user.id);
  if (itemId) {
    await prisma.cartItem.deleteMany({
      where: { id: itemId, cartId: cart.id },
    });
  } else {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }

  const refreshed = await getOrCreateUserCart(user.id);
  return NextResponse.json({ items: refreshed.items.map(serializeDbCartItem) });
}
