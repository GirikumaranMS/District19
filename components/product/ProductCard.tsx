"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Heart,
  Check,
  Star,
  Scissors,
  ImageOff,
  ChevronLeft,
  ChevronRight,
  Tag,
  X,
} from "lucide-react";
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
      className="absolute top-1.5 right-1.5 z-20 min-w-[40px] min-h-[40px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-full"
    >
      <span
        className={`card-media-pill w-8 h-8 rounded-full flex items-center justify-center border backdrop-blur-sm transition-colors duration-150 ease-out active:scale-[0.94] motion-reduce:transition-none ${
          liked
            ? "border-amber-400/80 text-amber-400"
            : "border-white/20 text-[#F5F5F5] hover:border-amber-400"
        }`}
      >
        <Heart
          className={`w-4 h-4 ${
            liked ? "fill-amber-400 text-amber-400" : ""
          } ${popping ? "animate-heart-pop" : ""}`}
          strokeWidth={1.85}
        />
      </span>
    </button>
  );
}

/**
 * Isolated bottom "ADD TO CART" control: reveals inline 1-tap sizes (<=5 sizes)
 * or opens the size sheet (>5 sizes) so product artwork remains completely clear.
 */
function CardAddToCartFooter({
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
  const [pickingSize, setPickingSize] = useState(false);
  const [addedSize, setAddedSize] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const availableSizes = sizes.filter((s) => s.stock > 0);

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
      setPickingSize(false);
      setTimeout(() => setAddedSize(null), 1800);
    }
  };

  const handlePrimaryClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSoldOut) return;

    if (availableSizes.length === 1) {
      void handleQuickAdd(availableSizes[0]);
      return;
    }

    if (sizes.length > 0 && sizes.length <= 5) {
      setPickingSize(true);
      return;
    }

    setIsSheetOpen(true);
  };

  return (
    <>
      <div className="relative z-20 mt-auto pt-2">
        {pickingSize ? (
          <div className="flex items-center gap-1 h-10">
            <div className="flex flex-1 items-center gap-1 overflow-x-auto scrollbar-none">
              {sizes.map((opt) => {
                const disabled = opt.stock <= 0;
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
                    aria-label={
                      disabled ? `Size ${opt.size} unavailable` : `Add size ${opt.size} to cart`
                    }
                    className={`flex-1 min-w-[32px] h-9 px-1 rounded-[6px] border text-[11px] font-bold uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      disabled
                        ? "border-white/10 text-[#737373] line-through opacity-45 cursor-not-allowed"
                        : "bg-[#161616] border-white/20 text-[#F5F5F5] hover:bg-amber-400 hover:border-amber-400 hover:text-[#0A0A0A]"
                    }`}
                  >
                    {opt.size}
                  </button>
                );
              })}
            </div>
            {isCustomizable && (
              <Link
                href={`/customize?product=${encodeURIComponent(slug)}`}
                onClick={(e) => e.stopPropagation()}
                title="Open Custom Studio"
                aria-label="Customize tee"
                className="h-9 px-2 inline-flex items-center justify-center rounded-[6px] border border-amber-400/50 bg-amber-400/10 text-amber-400 hover:bg-amber-400 hover:text-[#0A0A0A] transition-colors shrink-0"
              >
                <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setPickingSize(false);
              }}
              aria-label="Cancel size selection"
              className="h-9 w-8 inline-flex items-center justify-center rounded-[6px] border border-white/15 text-[#A3A3A3] hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isSoldOut}
            onClick={handlePrimaryClick}
            className={`w-full h-10 rounded-[6px] border text-[12px] font-bold uppercase tracking-[0.06em] transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.98] motion-reduce:transition-none ${
              isSoldOut
                ? "border-white/10 bg-[#161616] text-[#737373] cursor-not-allowed opacity-70"
                : addedSize
                  ? "border-amber-400 bg-amber-400 text-[#0A0A0A]"
                  : "border-white/20 bg-transparent text-[#F5F5F5] hover:border-amber-400 hover:bg-amber-400 hover:text-[#0A0A0A]"
            }`}
          >
            {isSoldOut ? (
              <span>SOLD OUT</span>
            ) : addedSize ? (
              <>
                <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                <span>ADDED ({addedSize})</span>
              </>
            ) : (
              <span>ADD TO CART</span>
            )}
          </button>
        )}
      </div>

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
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [shouldPreloadSecondary, setShouldPreloadSecondary] = useState(false);

  const validPrice = Number.isFinite(product?.price) && product.price > 0;
  const displayTitle = formatProductCardTitle(product?.name || "");

  // Deduplicate images by URL cleanly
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

  const safeImgIdx = uniqueImages.length > 0 ? activeImgIdx % uniqueImages.length : 0;
  const activeImage = uniqueImages[safeImgIdx];

  useEffect(() => {
    if (uniqueImages.length <= 1 || shouldPreloadSecondary) return;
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
  }, [uniqueImages.length, shouldPreloadSecondary]);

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
    uniqueImages[0]?.url ||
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
          className={`relative w-16 aspect-[3/4] shrink-0 rounded-[4px] bg-[#161616] overflow-hidden ${
            isSoldOut ? "opacity-60 grayscale-[50%]" : ""
          }`}
        >
          {uniqueImages[0]?.url && !primaryError ? (
            <Image
              src={uniqueImages[0].url}
              alt={`${displayTitle} - ${uniqueImages[0].viewType || "front"} view`}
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
                <span className="text-[11px] font-bold text-emerald-400">
                  {pricing.discountPercent}% OFF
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
      className={`group/card relative flex flex-col h-full rounded-[10px] bg-[#111111] border border-white/10 hover:border-white/25 transition-[border-color,transform,box-shadow] duration-250 ease-out hover:shadow-xl motion-reduce:transition-none [&:has(.stretched-card-link:focus-visible)]:ring-2 [&:has(.stretched-card-link:focus-visible)]:ring-amber-400 [&:has(.stretched-card-link:focus-visible)]:ring-offset-2 [&:has(.stretched-card-link:focus-visible)]:ring-offset-[#0A0A0A] overflow-hidden ${className}`}
    >
      {/* Inset Tall 3:4 Image Frame */}
      <div className="p-2 pb-0">
        <div className="relative aspect-[3/4] w-full rounded-[8px] bg-[#161616] overflow-hidden">
          {!primaryLoaded && !primaryError && activeImage?.url && (
            <div className="absolute inset-0 d19-shimmer pointer-events-none z-0" aria-hidden="true" />
          )}

          <div className={`relative w-full h-full ${isSoldOut ? "opacity-60 grayscale-[50%]" : ""}`}>
            {activeImage?.url && !primaryError ? (
              <Image
                src={activeImage.url}
                alt={`${displayTitle} - ${activeImage.viewType || "front"} view`}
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
          </div>

          {/* Top-left: max 1 priority badge */}
          {badge && (
            <div data-store-keep-dark="true" className="absolute top-2.5 left-2.5 z-20 pointer-events-none">
              <Badge variant={badge.tone}>{badge.label}</Badge>
            </div>
          )}

          {/* Top-right: compact wishlist heart */}
          <CardWishlistButton
            productId={product.id}
            name={displayTitle}
            slug={product.slug}
            price={pricing.price}
            compareAtPrice={pricing.priorPrice || undefined}
            imageUrl={fallbackImgUrl}
          />

          {/* Centered Left / Right Image Carousel Chevrons when 2+ images exist */}
          {uniqueImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPrimaryError(false);
                  setActiveImgIdx((idx) => (idx - 1 + uniqueImages.length) % uniqueImages.length);
                }}
                aria-label="Previous product image"
                className="card-carousel-arrow absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-[6px] flex items-center justify-center border border-white/20 backdrop-blur-sm opacity-90 lg:opacity-0 lg:group-hover/card:opacity-100 lg:focus-within:opacity-100 hover:bg-amber-400 hover:text-black hover:border-amber-400 transition-all focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPrimaryError(false);
                  setActiveImgIdx((idx) => (idx + 1) % uniqueImages.length);
                }}
                aria-label="Next product image"
                className="card-carousel-arrow absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-[6px] flex items-center justify-center border border-white/20 backdrop-blur-sm opacity-90 lg:opacity-0 lg:group-hover/card:opacity-100 lg:focus-within:opacity-100 hover:bg-amber-400 hover:text-black hover:border-amber-400 transition-all focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </>
          )}

          {/* Bottom-left Rating Pill (★ 4.6 | 233) */}
          {reviewSummary && (
            <div
              className="card-media-pill absolute bottom-2.5 left-2.5 z-20 pointer-events-none inline-flex items-center gap-1 px-2 py-1 rounded-[5px] border border-white/15 backdrop-blur-md text-[11px] font-semibold leading-none shadow-sm"
              aria-label={`Rated ${reviewSummary.rating} out of 5 from ${reviewSummary.count} reviews`}
            >
              <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{reviewSummary.rating}</span>
              <span className="opacity-35">|</span>
              <span className="tabular-nums opacity-80">{reviewSummary.count}</span>
            </div>
          )}

          {/* Bottom-right Overlapping Color Swatch Pill (●● 5) */}
          {variantColors.length > 0 && (
            <div
              className="card-media-pill absolute bottom-2.5 right-2.5 z-20 pointer-events-none inline-flex items-center gap-1.5 px-2 py-1 rounded-[5px] border border-white/15 backdrop-blur-md text-[11px] font-semibold leading-none shadow-sm"
              aria-label={`${variantColors.length} available colors`}
            >
              <span className="flex items-center -space-x-1.5">
                {variantColors.slice(0, 2).map((c) => (
                  <span
                    key={c.name}
                    className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0 shadow-xs"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </span>
              <span className="tabular-nums">{variantColors.length}</span>
            </div>
          )}
        </div>
      </div>

      {/* Info Stack: Price & Offer -> Value/Spec Strip -> Title -> Full-width ADD TO CART */}
      <div className="flex flex-col flex-1 p-3 pt-2.5 gap-1.5">
        {/* Row 1: Price, Strikethrough MRP & % OFF */}
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-[15px] sm:text-base font-bold text-[#F5F5F5] tabular-nums">
            {formatCurrency(pricing.price)}
          </span>
          {pricing.hasDiscount && pricing.priorPrice && (
            <>
              <span className="text-xs text-[#A3A3A3] line-through tabular-nums">
                {formatCurrency(pricing.priorPrice)}
              </span>
              <span className="text-xs font-bold text-emerald-400">
                {pricing.discountPercent}% OFF
              </span>
            </>
          )}
        </div>

        {/* Row 2: Value / Spec Highlight Strip */}
        {pricing.hasDiscount && pricing.priorPrice && pricing.priorPrice > pricing.price ? (
          <div className="card-offer-strip inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] text-[11px] font-semibold">
            <Tag className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Save {formatCurrency(pricing.priorPrice - pricing.price)}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#A3A3A3] min-h-[20px]">
            <span className="truncate">
              {fabricMicro || product.category?.name || "Streetwear Essential"}
            </span>
          </div>
        )}

        {/* Row 3: Single-line Truncated Title */}
        <h3 className="text-[13px] font-medium text-[#D4D4D4] leading-snug truncate">
          <Link
            href={`/product/${product.slug}`}
            onClick={onNavigate}
            className="stretched-card-link after:content-[''] after:absolute after:inset-0 after:z-10 focus:outline-none group-hover/card:text-white transition-colors"
          >
            {displayTitle}
          </Link>
        </h3>

        {/* Row 4: Full-Width Boxed ADD TO CART Button */}
        <CardAddToCartFooter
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
    </article>
  );
}

export const ProductCard = React.memo(ProductCardInner);
ProductCard.displayName = "ProductCard";
