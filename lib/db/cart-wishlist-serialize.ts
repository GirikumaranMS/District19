import prisma from "@/lib/db/prisma";
import { verifyAndPriceLineItem, loadPrintPricing } from "@/lib/db/pricing-server";

export interface SerializedCartItem {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  color: string;
  size: string;
  gsm?: number;
  imageUrl: string;
  quantity: number;
  stock?: number;
  isCustom?: boolean;
  customDesign?: Record<string, any>;
  priceSnapshot?: Record<string, any>;
}

export function serializeDbCartItem(dbItem: any): SerializedCartItem {
  let customDesign: Record<string, any> | undefined;
  if (dbItem.customDesignJson) {
    try {
      customDesign = JSON.parse(dbItem.customDesignJson);
    } catch {
      customDesign = undefined;
    }
  } else if (dbItem.customPlacements) {
    try {
      customDesign = JSON.parse(dbItem.customPlacements);
    } catch {
      customDesign = undefined;
    }
  }

  let priceSnapshot: Record<string, any> | undefined;
  if (dbItem.priceSnapshotJson) {
    try {
      priceSnapshot = JSON.parse(dbItem.priceSnapshotJson);
    } catch {
      priceSnapshot = undefined;
    }
  }

  const productSlug =
    dbItem.slug || dbItem.product?.slug || (dbItem.isCustom ? "customize" : "");
  const fallbackImage =
    dbItem.imageUrl ||
    dbItem.product?.images?.[0]?.url ||
    "/images/logo.png";

  return {
    id: dbItem.id,
    productId: dbItem.isCustom
      ? `custom-${customDesign?.garmentSlug || "oversized-tee"}`
      : dbItem.productId || "",
    variantId: dbItem.variantId || undefined,
    name: dbItem.productName || dbItem.product?.name || "District19 Streetwear",
    slug: productSlug,
    price: dbItem.price,
    compareAtPrice: dbItem.compareAtPrice ?? dbItem.variant?.compareAtPrice ?? dbItem.product?.compareAtPrice ?? undefined,
    color: dbItem.color || dbItem.variant?.colorName || "Black",
    size: dbItem.size || dbItem.variant?.size || "M",
    gsm: dbItem.gsm ?? customDesign?.gsm ?? dbItem.variant?.gsm ?? undefined,
    imageUrl: fallbackImage,
    quantity: dbItem.quantity,
    stock: dbItem.isCustom ? 50 : dbItem.variant?.stock ?? 50,
    isCustom: Boolean(dbItem.isCustom),
    ...(customDesign ? { customDesign } : {}),
    ...(priceSnapshot ? { priceSnapshot } : {}),
  };
}

export function buildCartMergeKey(item: {
  isCustom?: boolean;
  productId?: string | null;
  variantId?: string | null;
  size?: string | null;
  color?: string | null;
  customDesignId?: string | null;
  customDesign?: { designId?: string } | null;
}): string {
  if (item.isCustom) {
    const did = item.customDesignId || item.customDesign?.designId || "custom";
    return `custom::${did}::${item.size || "M"}::${item.color || "Black"}`;
  }
  return `prod::${item.productId || ""}::${item.variantId || ""}::${(item.size || "").toUpperCase()}::${(item.color || "").toLowerCase()}`;
}

export async function getOrCreateUserCart(userId: string) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          variant: true,
          product: {
            include: {
              images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
            },
          },
        },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            variant: true,
            product: {
              include: {
                images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
              },
            },
          },
        },
      },
    });
  }

  return cart;
}

export async function mergeItemsIntoUserCart(userId: string, rawGuestItems: any[], stampMergedAt = false) {
  const cart = await getOrCreateUserCart(userId);
  let printPricingCache: any = await loadPrintPricing();

  // Build map of existing DB rows keyed by identity
  const existingByKey = new Map<string, (typeof cart.items)[number]>();
  for (const row of cart.items) {
    existingByKey.set(
      buildCartMergeKey({
        isCustom: row.isCustom,
        productId: row.productId,
        variantId: row.variantId,
        size: row.size || row.variant?.size,
        color: row.color || row.variant?.colorName,
        customDesignId: row.customDesignId,
      }),
      row
    );
  }

  for (const raw of rawGuestItems) {
    const check = await verifyAndPriceLineItem(raw, printPricingCache);
    printPricingCache = check.printPricing;
    if (check.error || !check.item) continue;

    const verified = check.item;
    const key = buildCartMergeKey({
      isCustom: verified.isCustom,
      productId: verified.productId,
      variantId: verified.variantId,
      size: verified.size,
      color: verified.color,
      customDesignId: verified.customDesignId,
    });

    const existing = existingByKey.get(key);
    if (existing) {
      const mergedQty = Math.min(verified.stock, existing.quantity + verified.quantity);
      const updated = await prisma.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: mergedQty,
          price: verified.price,
          compareAtPrice: verified.compareAtPrice,
          ...(verified.priceSnapshotJson ? { priceSnapshotJson: verified.priceSnapshotJson } : {}),
          ...(verified.imageUrl ? { imageUrl: verified.imageUrl } : {}),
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
      existingByKey.set(key, updated);
    } else {
      const created = await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: verified.productId,
          variantId: verified.variantId,
          productName: verified.productName,
          slug: verified.slug,
          color: verified.color,
          size: verified.size,
          gsm: verified.gsm,
          imageUrl: verified.imageUrl,
          quantity: verified.quantity,
          price: verified.price,
          compareAtPrice: verified.compareAtPrice,
          isCustom: verified.isCustom,
          customDesignId: verified.customDesignId,
          customDesignJson: verified.customDesignJson,
          customArtworkUrl: verified.customArtworkUrl,
          customPlacements: verified.customPlacements,
          customNotes: verified.customNotes,
          priceSnapshotJson: verified.priceSnapshotJson,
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
      existingByKey.set(key, created);
    }
  }

  if (stampMergedAt) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { mergedAt: new Date() },
    });
  }

  const refreshed = await getOrCreateUserCart(userId);
  return refreshed.items.map(serializeDbCartItem);
}

export async function getOrCreateUserWishlist(userId: string) {
  let wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            include: {
              category: true,
              images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
            },
          },
        },
      },
    },
  });

  if (!wishlist) {
    wishlist = await prisma.wishlist.create({
      data: { userId },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
          include: {
            product: {
              include: {
                category: true,
                images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
              },
            },
          },
        },
      },
    });
  }

  return wishlist;
}

export function serializeWishlist(wishlist: Awaited<ReturnType<typeof getOrCreateUserWishlist>>) {
  const rawItems = Array.isArray(wishlist?.items) ? wishlist.items : [];
  return rawItems
    .filter((i) => Boolean(i?.product && i.product.isPublished))
    .map((i) => ({
      productId: i.product.id,
      name: String(i.product.name || "District19 Piece"),
      slug: String(i.product.slug || ""),
      price: Number(i.product.price || 0),
      ...(typeof i.product.compareAtPrice === "number"
        ? { compareAtPrice: i.product.compareAtPrice }
        : {}),
      imageUrl: i.product.images?.[0]?.url || "/images/logo.png",
      ...(i.product.category?.name ? { category: i.product.category.name } : {}),
      isNew: Boolean(i.product.isNew),
      isBestSeller: Boolean(i.product.isBestSeller),
    }));
}
