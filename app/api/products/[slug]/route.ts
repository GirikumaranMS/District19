import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { withPriorPrice, withPriorPrices } from "@/lib/pricing-history";

export async function GET(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;

    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          orderBy: [{ colorName: "asc" }, { size: "asc" }],
        },
        reviews: {
          where: { isApproved: true },
          include: { images: true },
          orderBy: { createdAt: "desc" },
        },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });

    if (!product || !product.isPublished) {
      return NextResponse.json({ message: "Product not found" }, { status: 404 });
    }

    // Fetch related products from same category or collection
    const relatedProducts = await prisma.product.findMany({
      where: {
        id: { not: product.id },
        isPublished: true,
        OR: [
          { categoryId: product.categoryId },
          { collectionId: product.collectionId },
        ],
      },
      take: 4,
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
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

    return NextResponse.json({
      product: withPriorPrice(product),
      relatedProducts: withPriorPrices(relatedProducts),
    });
  } catch (error: any) {
    console.error("Error fetching product detail:", error);
    return NextResponse.json({ message: "Failed to fetch product" }, { status: 500 });
  }
}
