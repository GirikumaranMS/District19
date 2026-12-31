"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Heart, ImageOff, Scissors } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  formatProductCardTitle,
  getDisplayPricing,
  getProductBadge,
  LOW_STOCK_THRESHOLD,
} from "@/lib/pricing-history";
import { useWishlist } from "@/lib/store/wishlist-context";
import { PRODUCT_SIZES } from "@/config/sizes";
import type { IndexedProduct } from "@/lib/search/client-index";

export type SearchViewStyle = "showcase" | "list";

interface SearchProductCardProps {
  product: IndexedProduct;
  viewStyle?: SearchViewStyle;
  isHighlighted?: boolean;
  onNavigate?: () => void;
}

const BADGE_CLASSES: Record<string, string> = {
  danger: "bg-red-950/90 text-red-200 border-red-500/40",
  amber: "bg-[#FBBF24] text-[#0A0A0A] border-[#FBBF24]",
  new: "bg-[#111111]/95 text-[#F5F5F5] border-white/25",
  subtle: "bg-[#181818]/95 text-[#D4D4D4] border-white/15",
};

function getCompactSpec(material?: string | null, fit?: string | null): string {
  const parts: string[] = [];
  if (material) {
    const gsm = material.match(/(\d{3}\s*GSM)/i);
    if (gsm) parts.push(gsm[1].toUpperCase().replace(/\s+/, " "));
  }
  if (fit) {
    if (/oversized/i.test(fit)) parts.push("Oversized");
    else if (/boxy/i.test(fit)) parts.push("Boxy Cut");
    else if (/relaxed/i.test(fit)) parts.push("Relaxed");
    else if (/regular/i.test(fit)) parts.push("Regular Fit");
  }
  return parts.join(" · ") || "Heavyweight Streetwear";
}

export function SearchProductCard({
  product,
  viewStyle = "showcase",
  isHighlighted = false,
  onNavigate,
}: SearchProductCardProps) {
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [imgError, setImgError] = useState(false);

  const title = formatProductCardTitle(product.name);
  const imageUrl = product.images?.[0]?.url || "";
  const liked = isInWishlist(product.id);

  const pricing = useMemo(
    () =>
      getDisplayPricing({
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        priorPrice: product.priorPrice,
        priceHistory: product.priceHistory as any,
      }),
    [product.price, product.compareAtPrice, product.priorPrice, product.priceHistory]
  );

  const totalStock = useMemo(
    () => (product.variants || []).reduce((sum, v) => sum + Math.max(0, v.stock), 0),
    [product.variants]
  );

  const isSoldOut = (product.variants || []).length > 0 && totalStock <= 0;

  const badge = useMemo(
    () =>
      getProductBadge({
        totalStock: (product.variants || []).length > 0 ? totalStock : 1,
        lowStockThreshold: LOW_STOCK_THRESHOLD,
        hasDiscount: pricing.hasDiscount,
        discountPercent: pricing.discountPercent,
        isLimitedDrop: product.isLimitedDrop,
        isNew: product.isNew,
        createdAt: product.createdAt,
        isBestSeller: product.isBestSeller,
      }),
    [
      product.variants,
      totalStock,
      pricing.hasDiscount,
      pricing.discountPercent,
      product.isLimitedDrop,
      product.isNew,
      product.createdAt,
      product.isBestSeller,
    ]
  );

  const uniqueColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of product.variants || []) {
      if (!map.has(v.colorName)) {
        map.set(v.colorName, v.colorHex || "#181818");
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [product.variants]);

  const inStockSizes = useMemo(() => {
    const active = new Set<string>();
    for (const v of product.variants || []) {
      if (v.stock > 0) active.add(v.size);
    }
    return PRODUCT_SIZES.filter((s) => active.has(s));
  }, [product.variants]);

  const specLine = getCompactSpec(product.material, product.fit);
  const isCustom =
    product.productType === "CUSTOM" || Boolean(product.tags && /custom/i.test(product.tags));

  const handleHeartClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist({
      productId: product.id,
      name: title,
      slug: product.slug,
      price: pricing.price,
      compareAtPrice: pricing.priorPrice ?? undefined,
      imageUrl: imageUrl || "/images/tee-boxy/front.webp",
    });
  };

  if (viewStyle === "list") {
    return (
      <article
        className={`group relative flex items-center gap-3.5 sm:gap-5 p-3 sm:p-4 rounded-[8px] border transition-all duration-200 ${
          isHighlighted
            ? "bg-[#171717] border-[#FBBF24] ring-1 ring-[#FBBF24]/50"
            : "bg-[#111111] border-white/10 hover:border-white/30 hover:bg-[#151515]"
        }`}
      >
        <div
          className={`relative w-20 sm:w-24 aspect-[4/5] shrink-0 rounded-[6px] bg-[#181818] border border-white/10 overflow-hidden ${
            isSoldOut ? "opacity-60 grayscale-[45%]" : ""
          }`}
        >
          {imageUrl && !imgError ? (
            <Image
              src={imageUrl}
              alt={title}
              fill
              sizes="112px"
              onError={() => setImgError(true)}
              className="object-cover group-hover:scale-[1.04] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#A3A3A3]">
              <ImageOff className="w-5 h-5" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center flex-wrap gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#FBBF24]">
              {product.category?.name || "District19"}
            </span>
            <span className="text-[11px] font-mono text-[#A3A3A3] hidden sm:inline">• {specLine}</span>
            {badge && (
              <span
                className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-[3px] border whitespace-nowrap ${
                  BADGE_CLASSES[badge.tone] || BADGE_CLASSES.subtle
                }`}
              >
                {badge.label}
              </span>
            )}
          </div>

          <h3 className="text-sm sm:text-base font-bold uppercase tracking-tight text-[#F5F5F5] leading-snug line-clamp-2">
            <Link
              href={`/product/${product.slug}`}
              onClick={onNavigate}
              className="after:content-[''] after:absolute after:inset-0 after:z-10 focus:outline-none"
            >
              {title}
            </Link>
          </h3>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A3A3A3]">
            {uniqueColors.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                {uniqueColors.slice(0, 4).map((c) => (
                  <span
                    key={c.name}
                    title={c.name}
                    className="w-3 h-3 rounded-full border border-white/30"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                {uniqueColors.length > 4 && (
                  <span className="text-[10px] font-mono">+{uniqueColors.length - 4}</span>
                )}
              </span>
            )}
            {inStockSizes.length > 0 ? (
              <span className="font-mono text-[11px] text-[#D4D4D4]">
                Sizes: {inStockSizes.slice(0, 5).join(", ")}
                {inStockSizes.length > 5 ? ` +${inStockSizes.length - 5}` : ""}
              </span>
            ) : isSoldOut ? (
              <span className="font-mono text-[11px] text-red-400">Out of stock</span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col items-end justify-between gap-2 shrink-0 pl-2">
          <button
            type="button"
            onClick={handleHeartClick}
            aria-label={liked ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
            className="relative z-20 w-9 h-9 rounded-full border border-white/10 bg-[#0A0A0A]/80 flex items-center justify-center text-[#A3A3A3] hover:text-[#FBBF24] hover:border-[#FBBF24]/50 transition-colors"
          >
            <Heart className={`w-4 h-4 ${liked ? "fill-[#FBBF24] text-[#FBBF24]" : ""}`} />
          </button>

          <div className="text-right">
            <div className="text-sm sm:text-base font-black text-[#F5F5F5] tabular-nums">
              {formatCurrency(pricing.price)}
            </div>
            {pricing.hasDiscount && pricing.priorPrice && (
              <div className="text-[11px] text-[#A3A3A3] line-through tabular-nums">
                {formatCurrency(pricing.priorPrice)}
              </div>
            )}
          </div>

          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider text-[#FBBF24] group-hover:translate-x-0.5 transition-transform">
            Inspect <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </article>
    );
  }

  // Distinct Search Showcase Card style (dark editorial split card with spec strip & clear non-wrapping badges)
  return (
    <article
      className={`group relative flex flex-col h-full rounded-[10px] border overflow-hidden transition-all duration-200 ${
        isHighlighted
          ? "bg-[#171717] border-[#FBBF24] ring-1 ring-[#FBBF24]/60 shadow-lg shadow-[#FBBF24]/10"
          : "bg-[#111111] border-white/12 hover:border-[#FBBF24]/70 hover:bg-[#151515]"
      }`}
    >
      {/* Top Studio Garment Stage */}
      <div className="relative aspect-[4/4.3] w-full bg-gradient-to-b from-[#1B1B1E] to-[#121214] overflow-hidden border-b border-white/10">
        {imageUrl && !imgError ? (
          <Image
            src={imageUrl}
            alt={title}
            fill
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 280px"
            onError={() => setImgError(true)}
            className={`object-cover group-hover:scale-[1.04] transition-transform duration-300 ${
              isSoldOut ? "opacity-60 grayscale-[45%]" : ""
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#A3A3A3]">
            <ImageOff className="w-7 h-7 opacity-60" aria-hidden="true" />
          </div>
        )}

        {/* Non-wrapping top-left status badge */}
        {badge && (
          <span
            className={`absolute top-2.5 left-2.5 z-20 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-[3px] border whitespace-nowrap pointer-events-none ${
              BADGE_CLASSES[badge.tone] || BADGE_CLASSES.subtle
            }`}
          >
            {badge.label}
          </span>
        )}

        {/* Top-right wishlist toggle */}
        <button
          type="button"
          onClick={handleHeartClick}
          aria-label={liked ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
          className="absolute top-2.5 right-2.5 z-20 w-9 h-9 rounded-full bg-[#0A0A0A]/80 backdrop-blur-sm border border-white/15 flex items-center justify-center text-[#F5F5F5] hover:border-[#FBBF24] hover:text-[#FBBF24] transition-colors"
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-[#FBBF24] text-[#FBBF24]" : ""}`} />
        </button>

        {/* Subtle bottom-left category chip */}
        <span className="absolute bottom-2.5 left-2.5 z-20 px-2 py-0.5 rounded-[3px] bg-[#0A0A0A]/85 backdrop-blur-sm border border-white/10 text-[10px] font-mono uppercase tracking-[0.08em] text-[#D4D4D4] whitespace-nowrap pointer-events-none">
          {product.category?.name || "Streetwear"}
        </span>
      </div>

      {/* Editorial Metadata Body */}
      <div className="flex-1 flex flex-col p-3.5 sm:p-4 gap-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#A3A3A3]">
          <span className="truncate">{specLine}</span>
          {isCustom && (
            <span className="inline-flex items-center gap-1 text-[#FBBF24] shrink-0">
              <Scissors className="w-3 h-3" /> Custom
            </span>
          )}
        </div>

        <h3 className="text-sm sm:text-[15px] font-bold uppercase tracking-tight text-[#F5F5F5] leading-snug line-clamp-2 min-h-[2.6em]">
          <Link
            href={`/product/${product.slug}`}
            onClick={onNavigate}
            className="after:content-[''] after:absolute after:inset-0 after:z-10 focus:outline-none group-hover:text-white"
          >
            {title}
          </Link>
        </h3>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {uniqueColors.length > 0 ? (
            <div className="flex items-center gap-1.5">
              {uniqueColors.slice(0, 4).map((c) => (
                <span
                  key={c.name}
                  title={c.name}
                  className="w-3 h-3 rounded-full border border-white/25"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              {uniqueColors.length > 4 && (
                <span className="text-[10px] font-mono text-[#A3A3A3]">
                  +{uniqueColors.length - 4}
                </span>
              )}
            </div>
          ) : (
            <span />
          )}

          {inStockSizes.length > 0 && (
            <span className="text-[10px] font-mono text-[#A3A3A3] whitespace-nowrap">
              {inStockSizes[0]}–{inStockSizes[inStockSizes.length - 1]}
            </span>
          )}
        </div>

        <div className="mt-auto pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-black text-[#F5F5F5] tabular-nums">
              {formatCurrency(pricing.price)}
            </span>
            {pricing.hasDiscount && pricing.priorPrice && (
              <span className="text-xs text-[#A3A3A3] line-through tabular-nums">
                {formatCurrency(pricing.priorPrice)}
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#FBBF24] group-hover:translate-x-0.5 transition-transform">
            View <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </article>
  );
}
