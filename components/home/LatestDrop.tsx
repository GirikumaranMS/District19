import React from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { staggerDelay } from "@/lib/motion";
import { PriceHistoryEntry } from "@/lib/pricing-history";

import { getPrimaryWeightBadgeText } from "@/config/garments";

interface ProductVariant {
  id: string;
  colorName: string;
  colorHex?: string | null;
  size: string;
  price?: number | null;
  stock: number;
}

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  price?: number;
  basePrice?: number;
  compareAtPrice?: number | null;
  priorPrice?: number | null;
  priceHistory?: PriceHistoryEntry[] | null;
  productType?: string | null;
  material?: string | null;
  fit?: string | null;
  tags?: string | null;
  isNew?: boolean;
  isBestSeller?: boolean;
  isLimitedDrop?: boolean;
  createdAt?: Date | string | null;
  category?: { name: string; slug: string } | null;
  images: { url: string; alt?: string | null; altText?: string | null; viewType?: string }[];
  variants: ProductVariant[];
  reviews?: { rating: number }[];
}

interface LatestDropProps {
  products: ProductItem[];
}

export function LatestDrop({ products }: LatestDropProps) {
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const hasNewThisWeek = products.some((p) => {
    if (!p.createdAt) return false;
    return new Date(p.createdAt).getTime() >= sevenDaysAgoMs;
  });

  return (
    <section id="latest-drop" className="pt-8 pb-16 sm:pt-12 sm:pb-20 bg-[#0A0A0A]">
      <div className="d19-container space-y-8">
        <Reveal>
          <SectionHeader
            eyebrow={hasNewThisWeek ? "New this week" : undefined}
            title="LATEST DROP"
            subtitle="Ready-made graphic drops and original streetwear blanks built to order."
            viewAllHref="/shop"
            viewAllLabel="View all"
          />
        </Reveal>

        {products && products.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5">
            {products.slice(0, 4).map((product, idx) => {
              const resolvedPrice =
                product.price ?? product.basePrice ?? product.variants?.[0]?.price ?? 0;

              return (
                <Reveal key={product.id} delay={staggerDelay(idx)} className="h-full">
                  <ProductCard
                    priority={idx < 4}
                    product={{
                      id: product.id,
                      name: product.name,
                      slug: product.slug,
                      price: resolvedPrice,
                      compareAtPrice: product.compareAtPrice,
                      priorPrice: product.priorPrice,
                      priceHistory: product.priceHistory,
                      productType: product.productType,
                      material: product.material,
                      fit: product.fit,
                      tags: product.tags,
                      isNew: product.isNew,
                      isBestSeller: product.isBestSeller,
                      isLimitedDrop: product.isLimitedDrop,
                      createdAt: product.createdAt,
                      category: product.category,
                      images: (product.images || []).map((img) => ({
                        url: img.url,
                        alt: img.alt || img.altText,
                        viewType: img.viewType,
                      })),
                      variants: (product.variants || []).map((v) => ({
                        id: v.id,
                        colorName: v.colorName,
                        colorHex: v.colorHex || "#181818",
                        size: v.size,
                        stock: v.stock,
                        price: v.price,
                      })),
                      reviews: product.reviews,
                    }}
                  />
                </Reveal>
              );
            })}
          </div>
        ) : (
          <Reveal>
            <div className="p-10 bg-[#111111] border border-white/10 rounded-[8px] text-center space-y-4 max-w-xl mx-auto">
              <div className="w-12 h-12 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mx-auto text-amber-400">
                <ShoppingBag className="w-6 h-6" strokeWidth={1.75} />
              </div>
              <h3 className="text-lg font-bold text-[#F5F5F5] uppercase">
                NEXT DROP LOADING
              </h3>
              <p className="text-sm font-sans text-[#A3A3A3] leading-relaxed">
                Explore Custom Studio to design your own tee in multiple fabric weights ({getPrimaryWeightBadgeText()}) with precision direct printing.
              </p>
              <div className="pt-2">
                <Link href="/customize">
                  <Button variant="primary" size="md">
                    ENTER CUSTOM STUDIO
                  </Button>
                </Link>
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
