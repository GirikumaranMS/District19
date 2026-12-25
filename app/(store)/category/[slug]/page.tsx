import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/db/prisma";
import { withPriorPrices } from "@/lib/pricing-history";
import { ProductGrid } from "@/components/product/ProductGrid";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props) {
  try {
    const category = await prisma.category.findUnique({
      where: { slug: params.slug },
    });

    if (!category) return { title: "Category" };

    return {
      title: `${category.name} T-Shirts`,
      description: category.description || `Shop premium ${category.name} streetwear t-shirts by District19.`,
    };
  } catch (error) {
    console.error("Error generating category metadata:", error);
    return { title: "Category" };
  }
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = params;

  let category: { id: string; name: string; description: string | null } | null = null;
  let dbUnavailable = false;

  try {
    category = await prisma.category.findUnique({
      where: { slug },
    });
  } catch (error) {
    console.error("Error fetching category:", error);
    dbUnavailable = true;
  }

  if (!dbUnavailable && !category) {
    notFound();
  }

  let products: any[] = [];
  if (category) {
    try {
      products = await prisma.product.findMany({
        where: {
          categoryId: category.id,
          isPublished: true,
        },
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
          },
          reviews: { where: { isApproved: true }, select: { rating: true } },
          priceHistory: {
            orderBy: { effectiveFrom: "asc" },
            select: { price: true, effectiveFrom: true },
          },
        },
      });
      products = withPriorPrices(products);
    } catch (error) {
      console.error("Error fetching category products:", error);
    }
  }

  const displayName = category?.name || slug.replace(/-/g, " ");

  return (
    <div className="d19-container py-10 space-y-10">
      {/* Category Header */}
      <div className="border-b border-[#222222] pb-8 space-y-3">
        <nav className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-500">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-white transition-colors">Shop</Link>
          <span>/</span>
          <span className="text-white">{displayName}</span>
        </nav>

        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          {displayName}
        </h1>
        {category?.description && (
          <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
            {category.description}
          </p>
        )}
      </div>

      {/* Grid */}
      <ProductGrid products={products} columns={4} />
    </div>
  );
}
