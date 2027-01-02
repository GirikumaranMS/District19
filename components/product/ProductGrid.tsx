import React from "react";
import Link from "next/link";
import { ProductCard, ProductCardProps } from "./ProductCard";
import { Button } from "@/components/ui/Button";
import { Sparkles, Instagram } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Reveal } from "@/components/ui/Reveal";
import { staggerDelay } from "@/lib/motion";

interface ProductGridProps {
  products: ProductCardProps["product"][];
  columns?: 2 | 3 | 4;
  prioritizeFirstFour?: boolean;
}

export function ProductGrid({
  products,
  columns = 4,
  prioritizeFirstFour = false,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="text-center py-20 bg-[#0E0E0E] border border-[#222222] p-8 max-w-2xl mx-auto rounded-2xl space-y-4">
        <span className="inline-block text-[10px] font-mono tracking-widest uppercase text-neutral-400 bg-[#1A1A1A] px-3 py-1 rounded-full border border-[#333]">
          CATALOG UPDATE IN PROGRESS
        </span>
        <h4 className="text-lg font-black uppercase tracking-tight text-white">
          NEXT STREETWEAR DROP COMING SOON
        </h4>
        <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
          No ready-made pieces are currently live in the public catalog. You can design your own custom-printed oversized tee in our Custom Studio or follow our Instagram for capsule drop alerts.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/customize">
            <Button variant="primary" size="md" className="text-xs tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> ENTER CUSTOM STUDIO
            </Button>
          </Link>
          <a
            href={siteConfig.social.instagram}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="md" className="text-xs tracking-widest flex items-center gap-1.5">
              <Instagram className="w-3.5 h-3.5" /> {siteConfig.social.instagramHandle}
            </Button>
          </a>
        </div>
      </div>
    );
  }

  const gridCols = {
    2: "grid-cols-2",
    3: "grid-cols-2 md:grid-cols-3",
    4: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
  };

  return (
    <div className={`grid ${gridCols[columns]} gap-3 lg:gap-5`}>
      {products.map((product, idx) => (
        <Reveal key={product.id} delay={staggerDelay(idx % 8, 60)} className="h-full">
          <ProductCard product={product} priority={prioritizeFirstFour && idx < 4} />
        </Reveal>
      ))}
    </div>
  );
}
