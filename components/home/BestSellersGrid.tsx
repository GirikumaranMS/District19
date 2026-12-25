import React from "react";
import { ProductGrid } from "@/components/product/ProductGrid";
import { SectionHeader } from "@/components/ui/SectionHeader";

interface BestSellersGridProps {
  products: any[];
}

export function BestSellersGrid({ products }: BestSellersGridProps) {
  if (!products || products.length === 0) return null;

  return (
    <section className="py-16 sm:py-20 bg-[#0A0A0A] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeader
          eyebrow="Proven staples"
          title="THE DISTRICT19 EDIT"
          subtitle="Most requested streetwear silhouettes across our community."
          viewAllHref="/shop?sort=bestseller"
          viewAllLabel="View all"
        />

        <ProductGrid products={products} columns={4} />
      </div>
    </section>
  );
}
