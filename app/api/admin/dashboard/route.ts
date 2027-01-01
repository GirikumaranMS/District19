import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireManagerAccess } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireManagerAccess(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [
      totalProducts,
      activeProducts,
      totalVariants,
      lowStockVariants,
      outOfStockVariants,
      priceCheckProductsCount,
      categoriesCount,
      lowStockList,
      recentProducts,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isPublished: true } }),
      prisma.productVariant.count(),
      prisma.productVariant.count({ where: { stock: { gt: 0, lt: 15 } } }),
      prisma.productVariant.count({ where: { stock: { lte: 0 } } }),
      prisma.product.count({ where: { price: { lte: 0 } } }),
      prisma.category.count(),
      prisma.productVariant.findMany({
        where: { stock: { lt: 15 } },
        orderBy: { stock: "asc" },
        take: 12,
        include: {
          product: { select: { id: true, name: true, category: { select: { name: true } } } },
        },
      }),
      prisma.product.findMany({
        orderBy: { updatedAt: "desc" },
        take: 8,
        select: {
          id: true,
          name: true,
          sku: true,
          price: true,
          isPublished: true,
          updatedAt: true,
          category: { select: { name: true } },
        },
      }),
    ]);

    return NextResponse.json(
      {
        role: auth.user.role,
        catalogMetrics: {
          totalProducts,
          activeProducts,
          totalVariants,
          lowStockVariants,
          outOfStockVariants,
          priceCheckProductsCount,
          categoriesCount,
        },
        lowStockList: lowStockList.map((v) => ({
          id: v.id,
          color: v.colorName,
          size: v.size,
          stock: v.stock,
          product: v.product,
        })),
        recentProducts: recentProducts.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          category: p.category?.name || "Uncategorized",
          price: p.price,
          isPublished: p.isPublished,
          updatedAt: p.updatedAt,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[admin/dashboard] error:", error);
    return NextResponse.json(
      { message: "Failed to load catalog dashboard metrics." },
      { status: 500 }
    );
  }
}
