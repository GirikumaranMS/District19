import React from "react";
import { ProductCard, ProductCardProps } from "./ProductCard";

interface ProductGridProps {
  products: ProductCardProps["product"][];
  columns?: 2 | 3 | 4;
}

export function ProductGrid({ products, columns = 4 }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="text-center py-16 bg-[#111111] border border-[#222222] p-8">
        <h4 className="text-sm font-black uppercase tracking-wider text-white">NO PIECES MATCH YOUR FILTER</h4>
        <p className="text-xs text-neutral-400 mt-1">Try resetting your filters or browsing all collections.</p>
      </div>
    );
  }

  const gridCols = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
  };

  return (
    <div className={`grid ${gridCols[columns]} gap-3 sm:gap-6`}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
