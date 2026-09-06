import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductGrid";

interface BestSellersGridProps {
  products: any[];
}

export function BestSellersGrid({ products }: BestSellersGridProps) {
  if (!products || products.length === 0) return null;

  return (
    <section className="py-16 sm:py-24 bg-[#0D0D0D] border-t border-[#1C1C1C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-10 gap-4">
          <div>
            <span className="text-xs font-mono font-bold tracking-widest text-neutral-400 uppercase">
              Proven Staples
            </span>
            <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
              THE DISTRICT19 EDIT
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              Most requested streetwear silhouettes across our community.
            </p>
          </div>

          <Link
            href="/shop?sort=bestseller"
            className="text-xs font-bold uppercase tracking-widest text-white hover:underline flex items-center gap-1.5"
          >
            <span>Shop Best Sellers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <ProductGrid products={products} columns={4} />
      </div>
    </section>
  );
}
