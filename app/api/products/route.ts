import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const categorySlug = searchParams.get("category");
    const collectionSlug = searchParams.get("collection");
    const sort = searchParams.get("sort") || "featured";
    const minPrice = searchParams.get("minPrice") ? parseFloat(searchParams.get("minPrice")!) : undefined;
    const maxPrice = searchParams.get("maxPrice") ? parseFloat(searchParams.get("maxPrice")!) : undefined;
    const size = searchParams.get("size");
    const color = searchParams.get("color");
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!) : 24;
    const isFeatured = searchParams.get("isFeatured") === "true" ? true : undefined;
    const isNew = searchParams.get("isNew") === "true" ? true : undefined;
    const isBestSeller = searchParams.get("isBestSeller") === "true" ? true : undefined;
    const isLimitedDrop = searchParams.get("isLimitedDrop") === "true" ? true : undefined;

    const where: any = {
      isPublished: true,
    };

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { tags: { contains: search } },
        { sku: { contains: search } },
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
          ...(color ? { colorName: { contains: color } } : {}),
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
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
        },
        reviews: {
          where: { isApproved: true },
          select: { rating: true },
        },
      },
    });

    const totalCount = await prisma.product.count({ where });

    return NextResponse.json({
      products,
      totalCount,
      count: products.length,
    });
  } catch (error: any) {
    console.error("Error fetching products:", error);
    return NextResponse.json({ message: "Failed to fetch products" }, { status: 500 });
  }
}
