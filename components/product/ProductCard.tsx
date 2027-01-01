"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Plus, Check, Star, Scissors, ImageOff } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";
import {
  formatProductCardTitle,
  getDisplayPricing,
  getProductBadge,
  LOW_STOCK_THRESHOLD,
  PriceHistoryEntry,
} from "@/lib/pricing-history";
import { Badge } from "@/components/ui/Badge";
import { QuickAddSizeSheet, SizeOption } from "./QuickAddSizeSheet";
import { PRODUCT_SIZES } from "@/config/sizes";

export interface ProductVariant {
  id: string;
  colorName: string;
  colorHex: string | null;
  size: string;
  stock: number;
  price?: number | null;
}

export interface ProductImage {
  id?: string;
  url: string;
  alt?: string | null;
  altText?: string | null;
  viewType?: string;
}

export interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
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
    images: ProductImage[];
    variants: ProductVariant[];
    reviews?: { rating: number }[];
  };
  variant?: "default" | "compact";
  priority?: boolean;
  className?: string;
  onNavigate?: () => void;
}

const SIZE_ORDER = PRODUCT_SIZES;

function extractFabricMicroLabel(material?: string | null, fit?: string | null): string | null {
  const parts: string[] = [];
  if (material) {
    const gsmMatch = material.match(/(\d{3}\s*GSM)/i);
    if (gsmMatch) {
      parts.push(gsmMatch[1].toUpperCase().replace(/\s+/, " "));
    }
  }
  if (fit) {
    if (/oversized/i.test(fit)) parts.push("Oversized");
    else if (/boxy/i.test(fit)) parts.push("Boxy fit");
    else if (/regular/i.test(fit)) parts.push("Regular fit");
    else if (/relaxed/i.test(fit)) parts.push("Relaxed fit");
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Isolated wishlist leaf so toggling one card's heart never re-renders the rest of the card.
 */
function CardWishlistButton({
  productId,
  name,
  slug,
  price,
  compareAtPrice,
  imageUrl,
  size = "md",
}: {
  productId: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  imageUrl: string;
  size?: "md" | "compact";
}) {
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [popping, setPopping] = useState(false);
  const liked = isInWishlist(productId);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = await toggleWishlist({
      productId,
      name,
      slug,
      price,
      compareAtPrice,
      imageUrl,
    });
    if (added) {
      setPopping(true);
      setTimeout(() => setPopping(false), 300);
    }
  };

  if (size === "compact") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={liked}
        aria-label={liked ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
        className="relative z-20 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[4px] text-[#A3A3A3] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors"
      >
        <Heart
          className={`w-[18px] h-[18px] ${
            liked ? "fill-amber-400 text-amber-400" : ""
          } ${popping ? "animate-heart-pop" : ""}`}
          strokeWidth={1.75}
        />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={liked}
      aria-label={liked ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      className="absolute top-1.5 right-1.5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
    >
      <span
        className={`w-10 h-10 rounded-full flex items-center justify-center border backdrop-blur-sm transition-colors duration-150 ease-out active:scale-[0.94] motion-reduce:transition-none ${
          liked
            ? "bg-[#0A0A0A]/85 border-amber-400/70 text-amber-400"
            : "bg-[#0A0A0A]/75 border-white/15 text-[#F5F5F5] hover:border-white/40"
        }`}
      >
        <Heart
          className={`w-[18px] h-[18px] ${
            liked ? "fill-amber-400 text-amber-400" : ""
          } ${popping ? "animate-heart-pop" : ""}`}
          strokeWidth={1.75}
        />
      </span>
    </button>
  );
}

/**
 * Isolated quick-add controls so cart updates never trigger sibling card re-renders.
 */
function CardQuickAddControls({
  productId,
  name,
  slug,
  price,
  priorPrice,
  imageUrl,
  defaultColor,
  sizes,
  isSoldOut,
  isCustomizable,
}: {
  productId: string;
  name: string;
  slug: string;
  price: number;
  priorPrice?: number | null;
  imageUrl: string;
  defaultColor: string;
  sizes: SizeOption[];
  isSoldOut: boolean;
  isCustomizable: boolean;
}) {
  const { addItem } = useCart();
  const [addedSize, setAddedSize] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const handleQuickAdd = async (opt: SizeOption) => {
    if (opt.stock <= 0 || isSoldOut) return;
    const ok = await addItem({
      productId,
      variantId: opt.variantId,
      name,
      slug,
      price: opt.price && opt.price > 0 ? opt.price : price,
      compareAtPrice: priorPrice || undefined,
      color: defaultColor,
      size: opt.size,
      imageUrl,
      quantity: 1,
      stock: opt.stock,
    });
    if (ok) {
      setAddedSize(opt.size);
      setTimeout(() => setAddedSize(null), 1600);
    }
  };

  return (
    <>
      {/* Desktop pointer-fine quick-add overlay bar */}
      <div className="card-quick-add-bar absolute inset-x-2 bottom-2 z-20 rounded-[4px] bg-[#0A0A0A]/92 backdrop-blur-md border border-white/15 p-2 shadow-xl">
        {isSoldOut ? (
          <div className="text-center py-1 text-[11px] font-mono uppercase tracking-[0.06em] text-[#A3A3A3]">
            Currently Sold Out
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#A3A3A3]">
                {addedSize ? `Added ${addedSize}` : "Quick add"}
              </span>
              {addedSize && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400">
                  <Check className="w-3 h-3" /> In bag
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {sizes.map((opt) => {
                const disabled = opt.stock <= 0;
                const justAdded = addedSize === opt.size;
                return (
                  <button
                    key={opt.size}
                    type="button"
                    disabled={disabled}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleQuickAdd(opt);
                    }}
                    aria-label={disabled ? `Size ${opt.size} unavailable` : `Quick add size ${opt.size}`}
                    className={`flex-1 min-w-[34px] h-8 px-1.5 rounded-[4px] border text-[11px] font-mono uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.97] motion-reduce:transition-none ${
                      disabled
                        ? "border-white/10 text-[#737373] line-through opacity-50 cursor-not-allowed"
                        : justAdded
                          ? "bg-amber-400 border-amber-400 text-[#0A0A0A] font-semibold"
                          : "bg-[#161616] border-white/15 text-[#F5F5F5] hover:bg-amber-400 hover:border-amber-400 hover:text-[#0A0A0A]"
                    }`}
                  >
                    {opt.size}
                  </button>
                );
              })}
              {isCustomizable && (
                <Link
                  href={`/customize?product=${encodeURIComponent(slug)}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-[4px] border border-amber-400/50 bg-amber-400/10 text-[11px] font-mono uppercase text-amber-300 hover:bg-amber-400 hover:text-[#0A0A0A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors"
                >
                  <Scissors className="w-3 h-3" aria-hidden="true" />
                  <span>Customize</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Touch device persistent "+" trigger -> bottom sheet */}
      {!isSoldOut ? (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsSheetOpen(true);
          }}
          aria-label={`Select size to quick add ${name}`}
          className="card-quick-add-touch absolute bottom-2 right-2 z-20 min-w-[44px] min-h-[44px] items-center justify-center rounded-[4px] bg-[#0A0A0A]/85 backdrop-blur-sm border border-white/25 text-[#F5F5F5] hover:border-amber-400 hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.95] transition-colors"
        >
          <Plus className="w-5 h-5" strokeWidth={1.75} />
        </button>
      ) : (
        <span className="card-quick-add-touch absolute bottom-2 right-2 z-20 px-2.5 py-1.5 rounded-[4px] bg-[#161616]/90 border border-white/10 text-[11px] font-mono uppercase text-[#A3A3A3]">
          Sold out
        </span>
      )}

      <QuickAddSizeSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        productName={name}
        productSlug={slug}
        price={price}
        priorPrice={priorPrice}
        sizes={sizes}
        isCustomizable={isCustomizable}
        onSelectSize={handleQuickAdd}
      />
    </>
  );
}

function ProductCardInner({
  product,
  variant = "default",
  priority = false,
  className = "",
  onNavigate,
}: ProductCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const [primaryLoaded, setPrimaryLoaded] = useState(false);
  const [primaryError, setPrimaryError] = useState(false);
  const [shouldPreloadSecondary, setShouldPreloadSecondary] = useState(false);

  const validPrice = Number.isFinite(product?.price) && product.price > 0;
  const displayTitle = formatProductCardTitle(product?.name || "");

  // Deduplicate images by URL so duplicate rows (e.g. repeated front URLs) don't fake a crossfade
  const uniqueImages = useMemo(() => {
    const seen = new Set<string>();
    const list: ProductImage[] = [];
    for (const img of product.images || []) {
      const url = img?.url?.trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      list.push(img);
    }
    return list;
  }, [product.images]);

  const primaryImage = uniqueImages[0];
  const secondaryImage =
    uniqueImages.find((img) => img.url !== primaryImage?.url && img.viewType === "back") ||
    uniqueImages.find((img) => img.url !== primaryImage?.url);

  // Preload secondary image smoothly when card approaches viewport or receives pointer focus
  useEffect(() => {
    if (!secondaryImage || shouldPreloadSecondary) return;
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShouldPreloadSecondary(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldPreloadSecondary(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [secondaryImage, shouldPreloadSecondary]);

  const pricing = useMemo(
    () =>
      getDisplayPricing({
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        priorPrice: product.priorPrice,
        priceHistory: product.priceHistory,
      }),
    [product.price, product.compareAtPrice, product.priorPrice, product.priceHistory]
  );

  const variantColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of product.variants || []) {
      if (!map.has(v.colorName)) {
        map.set(v.colorName, v.colorHex || "#181818");
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [product.variants]);

  const defaultColor = variantColors[0]?.name || "Obsidian Black";

  // Build size list with aggregated stock per size across active variants (or fallback sizes if variants empty)
  const sizeOptions: SizeOption[] = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return [];
    }
    const bySize = new Map<string, SizeOption>();
    for (const v of product.variants) {
      const existing = bySize.get(v.size);
      if (!existing) {
        bySize.set(v.size, {
          size: v.size,
          stock: Math.max(0, v.stock),
          variantId: v.id,
          price: v.price ?? undefined,
        });
      } else {
        existing.stock += Math.max(0, v.stock);
        if (v.stock > 0 && (!existing.variantId || existing.stock === v.stock)) {
          existing.variantId = v.id;
        }
      }
    }
    return Array.from(bySize.values()).sort((a, b) => {
      const ia = SIZE_ORDER.indexOf(a.size.toUpperCase() as (typeof SIZE_ORDER)[number]);
      const ib = SIZE_ORDER.indexOf(b.size.toUpperCase() as (typeof SIZE_ORDER)[number]);
      if (ia === -1 && ib === -1) return a.size.localeCompare(b.size);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [product.variants]);

  const totalStock = useMemo(() => {
    if (!product.variants || product.variants.length === 0) return 0;
    return product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  }, [product.variants]);

  const isSoldOut = totalStock <= 0;

  const badge = useMemo(
    () =>
      getProductBadge({
        totalStock,
        lowStockThreshold: LOW_STOCK_THRESHOLD,
        hasDiscount: pricing.hasDiscount,
        discountPercent: pricing.discountPercent,
        isLimitedDrop: product.isLimitedDrop,
        isNew: product.isNew,
        createdAt: product.createdAt,
        isBestSeller: product.isBestSeller,
      }),
    [
      totalStock,
      pricing.hasDiscount,
      pricing.discountPercent,
      product.isLimitedDrop,
      product.isNew,
      product.createdAt,
      product.isBestSeller,
    ]
  );

  const reviewSummary = useMemo(() => {
    const reviews = product.reviews || [];
    if (reviews.length === 0) return null;
    const avg = reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length;
    return {
      rating: avg.toFixed(1),
      count: reviews.length,
    };
  }, [product.reviews]);

  const fabricMicro = extractFabricMicroLabel(product.material, product.fit);
  const isCustomizable =
    product.productType === "CUSTOM" ||
    Boolean(product.tags && /custom/i.test(product.tags));
  const fallbackImgUrl =
    primaryImage?.url ||
    "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80";

  if (!validPrice) {
    console.warn(
      `[ProductCard] Skipping invalid/zero price product "${product?.slug || product?.id || "unknown"}":`,
      product?.price
    );
    return null;
  }

  // Compact variant (Search suggestions & compact shelves)
  if (variant === "compact") {
    return (
      <article
        ref={cardRef}
        className={`group/card relative flex items-center gap-3.5 p-2.5 rounded-[8px] bg-[#111111] border border-white/10 hover:border-white/25 transition-[border-color,transform] duration-250 ease-out active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 [&:has(.stretched-card-link:focus-visible)]:ring-2 [&:has(.stretched-card-link:focus-visible)]:ring-amber-400 [&:has(.stretched-card-link:focus-visible)]:ring-offset-2 [&:has(.stretched-card-link:focus-visible)]:ring-offset-[#0A0A0A] ${className}`}
      >
        <div
          className={`relative w-16 aspect-[4/5] shrink-0 rounded-[4px] bg-[#161616] overflow-hidden ${
            isSoldOut ? "opacity-60 grayscale-[50%]" : ""
          }`}
        >
          {primaryImage?.url && !primaryError ? (
            <Image
              src={primaryImage.url}
              alt={`${displayTitle} - ${primaryImage.viewType || "front"} view`}
              fill
              sizes="80px"
              onLoad={() => setPrimaryLoaded(true)}
              onError={() => setPrimaryError(true)}
              className="object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#A3A3A3]">
              <ImageOff className="w-4 h-4" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#A3A3A3] truncate">
              {product.category?.name || "District19"}
            </span>
            {badge && <Badge variant={badge.tone}>{badge.label}</Badge>}
          </div>
          <h3 className="text-[15px] font-medium text-[#F5F5F5] leading-snug line-clamp-1">
            <Link
              href={`/product/${product.slug}`}
              onClick={onNavigate}
              className="stretched-card-link after:content-[''] after:absolute after:inset-0 after:z-10 focus:outline-none"
            >
              {displayTitle}
            </Link>
          </h3>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-[#F5F5F5] tabular-nums">
              {formatCurrency(pricing.price)}
            </span>
            {pricing.hasDiscount && pricing.priorPrice && (
              <>
                <span className="text-xs text-[#A3A3A3] line-through tabular-nums">
                  {formatCurrency(pricing.priorPrice)}
                </span>
                <span className="text-[11px] font-mono text-amber-400">
                  -{pricing.discountPercent}%
                </span>
              </>
            )}
          </div>
        </div>

        <CardWishlistButton
          productId={product.id}
          name={displayTitle}
          slug={product.slug}
          price={pricing.price}
          compareAtPrice={pricing.priorPrice || undefined}
          imageUrl={fallbackImgUrl}
          size="compact"
        />
      </article>
    );
  }

  return (
    <article
      ref={cardRef}
      onMouseEnter={() => {
        if (!shouldPreloadSecondary) setShouldPreloadSecondary(true);
      }}
      onFocusCapture={() => {
        if (!shouldPreloadSecondary) setShouldPreloadSecondary(true);
      }}
      className={`group/card relative flex flex-col h-full rounded-[8px] bg-[#111111] border border-white/10 hover:border-white/25 transition-[border-color,transform] duration-250 ease-out active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 [&:has(.stretched-card-link:focus-visible)]:ring-2 [&:has(.stretched-card-link:focus-visible)]:ring-amber-400 [&:has(.stretched-card-link:focus-visible)]:ring-offset-2 [&:has(.stretched-card-link:focus-visible)]:ring-offset-[#0A0A0A] overflow-hidden ${className}`}
    >
      {/* 4:5 Image Surface */}
      <div className="relative aspect-[4/5] w-full bg-[#161616] overflow-hidden">
        {/* Shimmer while loading primary image */}
        {!primaryLoaded && !primaryError && primaryImage?.url && (
          <div className="absolute inset-0 d19-shimmer pointer-events-none z-0" aria-hidden="true" />
        )}

        <div className={`relative w-full h-full ${isSoldOut ? "opacity-60 grayscale-[50%]" : ""}`}>
          {primaryImage?.url && !primaryError ? (
            <Image
              src={primaryImage.url}
              alt={`${displayTitle} - ${primaryImage.viewType || "front"} view`}
              fill
              priority={priority}
              sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
              onLoad={() => setPrimaryLoaded(true)}
              onError={() => setPrimaryError(true)}
              className="card-image-primary card-image-zoom object-cover z-[1] transition-transform duration-400 ease-out"
            />
          ) : (
            <div className="relative z-[1] w-full h-full flex flex-col items-center justify-center gap-2 bg-[#161616] text-[#A3A3A3]">
              <ImageOff className="w-7 h-7 opacity-60" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-[11px] font-mono uppercase tracking-[0.08em]">
                Image unavailable
              </span>
            </div>
          )}

          {/* Secondary hover crossfade image (desktop hover only, when distinct photo exists) */}
          {secondaryImage && shouldPreloadSecondary && (
            <Image
              src={secondaryImage.url}
              alt={`${displayTitle} - ${secondaryImage.viewType || "alternate"} view`}
              fill
              sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
              className="card-image-secondary card-image-zoom object-cover z-[2] opacity-0 transition-[opacity,transform] duration-250 ease-out pointer-events-none"
            />
          )}
        </div>

        {/* Top-left: max 1 priority badge */}
        {badge && (
          <div data-store-keep-dark="true" className="absolute top-2.5 left-2.5 z-20 pointer-events-none">
            <Badge variant={badge.tone}>{badge.label}</Badge>
          </div>
        )}

        {/* Top-right: 40px heart inside 44px hit target */}
        <CardWishlistButton
          productId={product.id}
          name={displayTitle}
          slug={product.slug}
          price={pricing.price}
          compareAtPrice={pricing.priorPrice || undefined}
          imageUrl={fallbackImgUrl}
        />

        {/* Quick add controls (desktop slide-up bar + touch "+" sheet trigger) */}
        <CardQuickAddControls
          productId={product.id}
          name={displayTitle}
          slug={product.slug}
          price={pricing.price}
          priorPrice={pricing.priorPrice}
          imageUrl={fallbackImgUrl}
          defaultColor={defaultColor}
          sizes={sizeOptions}
          isSoldOut={isSoldOut}
          isCustomizable={isCustomizable}
        />
      </div>

      {/* Info Block (pinned price row at bottom for equal-height grid alignment) */}
      <div className="flex flex-col flex-1 p-3.5 sm:p-4 gap-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#A3A3A3] truncate">
            {product.category?.name || "Streetwear"}
          </span>
          {reviewSummary && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-mono text-[#F5F5F5] shrink-0"
              aria-label={`Rated ${reviewSummary.rating} out of 5 from ${reviewSummary.count} reviews`}
            >
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span>{reviewSummary.rating}</span>
            </span>
          )}
        </div>

        <h3 className="text-[15px] sm:text-base font-medium text-[#F5F5F5] leading-snug line-clamp-2 min-h-[2.6em]">
          <Link
            href={`/product/${product.slug}`}
            onClick={onNavigate}
            className="stretched-card-link after:content-[''] after:absolute after:inset-0 after:z-10 focus:outline-none group-hover/card:text-white transition-colors"
          >
            {displayTitle}
          </Link>
        </h3>

        {(variantColors.length > 0 || fabricMicro) && (
          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            {variantColors.length > 0 && (
              <div className="flex items-center gap-1.5" aria-label="Available colors">
                {variantColors.slice(0, 4).map((c) => (
                  <span
                    key={c.name}
                    title={c.name}
                    className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                {variantColors.length > 4 && (
                  <span className="text-[11px] font-mono text-[#A3A3A3]">
                    +{variantColors.length - 4}
                  </span>
                )}
              </div>
            )}
            {fabricMicro && (
              <span className="text-[11px] font-mono text-[#A3A3A3] truncate">
                {fabricMicro}
              </span>
            )}
          </div>
        )}

        {/* Price Row pinned to bottom */}
        <div className="mt-auto pt-2.5 border-t border-white/10 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base font-semibold text-[#F5F5F5] tabular-nums">
              {formatCurrency(pricing.price)}
            </span>
            {pricing.hasDiscount && pricing.priorPrice && (
              <>
                <span className="text-xs text-[#A3A3A3] line-through tabular-nums">
                  {formatCurrency(pricing.priorPrice)}
                </span>
                <span className="text-xs font-mono font-medium text-amber-400">
                  -{pricing.discountPercent}%
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export const ProductCard = React.memo(ProductCardInner);
ProductCard.displayName = "ProductCard";
