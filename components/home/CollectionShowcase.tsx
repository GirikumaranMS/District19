import React from "react";
import prisma from "@/lib/db/prisma";
import { withPriorPrices } from "@/lib/pricing-history";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeader } from "@/components/ui/SectionHeader";

export async function CollectionShowcase() {
  let rawProducts: any[] = [];
  try {
    rawProducts = await prisma.product.findMany({
      where: {
        isPublished: true,
        collection: { slug: "the-essentials" },
      },
      take: 4,
      orderBy: { createdAt: "desc" },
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

    if (rawProducts.length === 0) {
      rawProducts = await prisma.product.findMany({
        where: { isPublished: true, isFeatured: true },
        take: 4,
        orderBy: { createdAt: "desc" },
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
    }
  } catch (err) {
    console.error("[CollectionShowcase] DB fetch error:", err);
  }

  const products = withPriorPrices(rawProducts);
  if (products.length === 0) return null;

  return (
    <section className="py-16 sm:py-20 bg-[#0A0A0A] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeader
          eyebrow="District / 01 drop"
          title="THE ESSENTIALS CAPSULE"
          subtitle="Four foundational silhouettes engineered for everyday rotation."
          viewAllHref="/collections/the-essentials"
          viewAllLabel="View all"
        />

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
