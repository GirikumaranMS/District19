import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { withPriorPrices } from "@/lib/pricing-history";
import { isProductSize } from "@/config/sizes";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const categorySlug = searchParams.get("category");
    const collectionSlug = searchParams.get("collection");
    const sort = searchParams.get("sort") || "featured";
    const rawMin = searchParams.get("minPrice") ? parseFloat(searchParams.get("minPrice")!) : undefined;
    const rawMax = searchParams.get("maxPrice") ? parseFloat(searchParams.get("maxPrice")!) : undefined;
    const minPrice = rawMin !== undefined && Number.isFinite(rawMin) ? rawMin : undefined;
    const maxPrice = rawMax !== undefined && Number.isFinite(rawMax) ? rawMax : undefined;
    const size = searchParams.get("size");
    if (size && !isProductSize(size)) {
      return NextResponse.json({ message: "Unsupported product size." }, { status: 400 });
    }
    const color = searchParams.get("color");
    const parsedLimit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 160;
    const limit = Number.isFinite(parsedLimit) ? Math.min(250, Math.max(1, parsedLimit)) : 160;
    const isLite = searchParams.get("lite") === "1";
    const isFeatured = searchParams.get("isFeatured") === "true" ? true : undefined;
    const isNew = searchParams.get("isNew") === "true" ? true : undefined;
    const isBestSeller = searchParams.get("isBestSeller") === "true" ? true : undefined;
    const isLimitedDrop = searchParams.get("isLimitedDrop") === "true" ? true : undefined;

    const where: any = {
      isPublished: true,
      ...(process.env.NODE_ENV === "production" ? { NOT: { tags: { contains: "demo" } } } : {}),
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { tags: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
      ];
    }

    if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    if (collectionSlug) {
      where.collection = { slug: collectionSlug };
    }

    if (isFeatured !== undefined) where.isFeatured = isFeatured;
    if (isNew !== undefined) where.isNew = isNew;
    if (isBestSeller !== undefined) where.isBestSeller = isBestSeller;
    if (isLimitedDrop !== undefined) where.isLimitedDrop = isLimitedDrop;

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    if (size || color) {
      where.variants = {
        some: {
          ...(size ? { size: { equals: size } } : {}),
          ...(color ? { colorName: { contains: color, mode: "insensitive" } } : {}),
          isActive: true,
        },
      };
    }

    // Sorting order
    let orderBy: any = { createdAt: "desc" };
    if (sort === "price_asc") {
      orderBy = { price: "asc" };
    } else if (sort === "price_desc") {
      orderBy = { price: "desc" };
    } else if (sort === "newest") {
      orderBy = { createdAt: "desc" };
    } else if (sort === "bestseller") {
      orderBy = [{ isBestSeller: "desc" }, { createdAt: "desc" }];
    } else if (sort === "featured") {
      orderBy = [{ isFeatured: "desc" }, { createdAt: "desc" }];
    }

    const products = await prisma.product.findMany({
      where,
      orderBy,
      take: limit,
      include: {
        category: { select: { name: true, slug: true } },
        collection: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" }, ...(isLite ? { take: 2 } : {}) },
        variants: {
          where: { isActive: true },
          select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
        },
        ...(isLite
          ? {}
          : {
              reviews: {
                where: { isApproved: true },
                select: { rating: true },
              },
            }),
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });

    const totalCount =
      products.length < limit ? products.length : await prisma.product.count({ where });

    return NextResponse.json({
      products: withPriorPrices(products),
      totalCount,
      count: products.length,
    });
  } catch (error: any) {
    console.error("Error fetching products:", error);
    return NextResponse.json({ message: "Failed to fetch products" }, { status: 500 });
  }
}
