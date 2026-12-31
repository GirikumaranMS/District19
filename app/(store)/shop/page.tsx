import React from "react";
import type { Metadata } from "next";
import prisma from "@/lib/db/prisma";
import { withPriorPrices } from "@/lib/pricing-history";
import { SHOP_PRICE_RANGES } from "@/config/shop";
import {
  ShopCatalogClient,
  type ShopFiltersState,
} from "@/components/product/ShopCatalogClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop All Streetwear",
  description:
    "Explore oversized graphic tees, heavyweight cotton blanks, and limited drops from District19.",
};

interface ShopPageProps {
  searchParams?: Record<string, string | string[] | undefined>;
}

function readParam(val: string | string[] | undefined, fallback = "all"): string {
  if (Array.isArray(val)) return val[0] || fallback;
  return val || fallback;
}

export default async function ShopPage({ searchParams = {} }: ShopPageProps) {
  const filters: ShopFiltersState = {
    category: readParam(searchParams.category, "all"),
    tag: readParam(searchParams.tag, "all"),
    size: readParam(searchParams.size, "all"),
    color: readParam(searchParams.color, "all"),
    price: readParam(searchParams.price, "all"),
    sort: readParam(searchParams.sort, "featured"),
    q: readParam(searchParams.q, ""),
  };

  const isProduction = process.env.NODE_ENV === "production";
  const andConditions: Array<Record<string, unknown>> = [
    { isPublished: true },
    ...(isProduction ? [{ NOT: { tags: { contains: "demo" } } }] : []),
  ];

  if (filters.category !== "all") {
    andConditions.push({
      category: { slug: filters.category },
    });
  }

  if (filters.tag === "best-sellers") {
    andConditions.push({ isBestSeller: true });
  } else if (filters.tag === "limited-drops") {
    andConditions.push({ isLimitedDrop: true });
  }

  if (filters.size !== "all" || filters.color !== "all") {
    andConditions.push({
      variants: {
        some: {
          isActive: true,
          stock: { gt: 0 },
          ...(filters.size !== "all" ? { size: filters.size } : {}),
          ...(filters.color !== "all"
            ? { colorName: { contains: filters.color, mode: "insensitive" } }
            : {}),
        },
      },
    });
  }

  const priceObj = SHOP_PRICE_RANGES.find((p) => p.value === filters.price);
  if (priceObj && priceObj.value !== "all") {
    andConditions.push({
      price: {
        ...(priceObj.min !== undefined ? { gte: priceObj.min } : {}),
        ...(priceObj.max !== undefined ? { lte: priceObj.max } : {}),
      },
    });
  }

  if (filters.q.trim()) {
    const q = filters.q.trim();
    andConditions.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const orderBy =
    filters.sort === "newest"
      ? [{ createdAt: "desc" as const }]
      : filters.sort === "bestseller"
        ? [{ isBestSeller: "desc" as const }, { createdAt: "desc" as const }]
        : filters.sort === "price_asc"
          ? [{ price: "asc" as const }]
          : filters.sort === "price_desc"
            ? [{ price: "desc" as const }]
            : [{ isFeatured: "desc" as const }, { createdAt: "desc" as const }];

  let products: any[] = [];
  try {
    const raw = await prisma.product.findMany({
      where: { AND: andConditions },
      take: 160,
      orderBy,
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            colorName: true,
            colorHex: true,
            size: true,
            price: true,
            stock: true,
            imageUrl: true,
          },
        },
        reviews: {
          where: { isApproved: true },
          select: { rating: true },
        },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    products = withPriorPrices(raw);
  } catch (err) {
    console.error("Failed loading SSR catalog:", err);
  }

  return <ShopCatalogClient products={products} filters={filters} />;
}
