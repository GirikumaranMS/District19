import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import prisma from "@/lib/db/prisma";
import { withPriorPrices } from "@/lib/pricing-history";

export const dynamic = "force-dynamic";

const fetchCachedSearchIndex = unstable_cache(
  async () => {
    const isProd = process.env.NODE_ENV === "production";
    const products = await prisma.product.findMany({
      where: {
        isPublished: true,
        ...(isProd ? { NOT: { tags: { contains: "demo" } } } : {}),
      },
      orderBy: [{ isBestSeller: "desc" }, { isFeatured: "desc" }, { createdAt: "desc" }],
      take: 250,
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        price: true,
        compareAtPrice: true,
        productType: true,
        material: true,
        fit: true,
        tags: true,
        isNew: true,
        isBestSeller: true,
        isLimitedDrop: true,
        createdAt: true,
        category: { select: { name: true, slug: true } },
        collection: { select: { name: true, slug: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          take: 2,
          select: { url: true, alt: true, viewType: true },
        },
        variants: {
          where: { isActive: true },
          select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
        },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });

    const items = withPriorPrices(products);
    const popular = items.slice(0, 4);
    return { items, popular };
  },
  ["district19-search-index-v1"],
  { revalidate: 60 }
);

export async function GET() {
  try {
    const data = await fetchCachedSearchIndex();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[search-index] Failed to build product search index:", error);
    return NextResponse.json({ message: "Failed to load search index" }, { status: 500 });
  }
}
