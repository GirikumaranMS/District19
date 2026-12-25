"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Heart, Scissors, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FilterChip, InfoChip } from "@/components/ui/Chip";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ProductCard, ProductCardProps } from "@/components/product/ProductCard";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";
import { useWishlist } from "@/lib/store/wishlist-context";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date();
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY_MS).toISOString();

const IMG_FRONT =
  "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80";
const IMG_BACK =
  "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=80";
const IMG_ALT =
  "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=800&q=80";

function makeFixture(
  id: string,
  overrides: Partial<ProductCardProps["product"]>
): ProductCardProps["product"] {
  return {
    id,
    name: "Signature Oversized Tee",
    slug: "district19-heavyweight-oversized-tee",
    price: 1199,
    material: "100% Heavyweight Combed Cotton (240 GSM)",
    fit: "Oversized Boxy Fit",
    category: { name: "Oversized", slug: "oversized" },
    images: [
      { url: IMG_FRONT, viewType: "front" },
      { url: IMG_BACK, viewType: "back" },
    ],
    variants: [
      { id: `${id}-s`, colorName: "Obsidian Black", colorHex: "#0A0A0A", size: "S", stock: 12 },
      { id: `${id}-m`, colorName: "Obsidian Black", colorHex: "#0A0A0A", size: "M", stock: 12 },
      { id: `${id}-l`, colorName: "Raw Off-White", colorHex: "#F5F5F5", size: "L", stock: 0 },
      { id: `${id}-xl`, colorName: "Concrete Grey", colorHex: "#5A5A5A", size: "XL", stock: 8 },
    ],
    createdAt: daysAgo(30),
    ...overrides,
  };
}

export function UiKitShowcase() {
  const [selectedFilter, setSelectedFilter] = useState("oversized");
  const { items: wishlistItems } = useWishlist();

  // Seed one visual preview card state label without polluting persisted wishlist store
  const [forceWishlistPreview] = useState(true);
  void wishlistItems;
  void forceWishlistPreview;

  useEffect(() => {
    document.title = "UI Kit · District19";
  }, []);

  const cards: Array<{ label: string; product: ProductCardProps["product"]; testId: string }> = [
    {
      label: "Default (Hover 2nd Image)",
      testId: "uikit-card-default",
      product: makeFixture("uk-default", {
        name: "District19 Heavyweight Oversized Tee",
        variants: [
          { id: "d1", colorName: "Black", colorHex: "#0A0A0A", size: "S", stock: 15 },
          { id: "d2", colorName: "White", colorHex: "#F5F5F5", size: "M", stock: 15 },
          { id: "d3", colorName: "Grey", colorHex: "#525252", size: "L", stock: 15 },
          { id: "d4", colorName: "Olive", colorHex: "#4A5340", size: "XL", stock: 15 },
          { id: "d5", colorName: "Rust", colorHex: "#9A3412", size: "XXL", stock: 15 },
        ],
        reviews: [{ rating: 5 }, { rating: 5 }, { rating: 4 }],
      }),
    },
    {
      label: "Genuine Discount (30d Prior Price)",
      testId: "uikit-card-discount",
      product: makeFixture("uk-discount", {
        name: "Street Code Graphic Tee",
        price: 1099,
        compareAtPrice: 1499,
        priceHistory: [
          { price: 1499, effectiveFrom: daysAgo(15) },
          { price: 1099, effectiveFrom: daysAgo(1) },
        ],
      }),
    },
    {
      label: "No Discount (Single Price / Unverified MRP Ignored)",
      testId: "uikit-card-nodiscount",
      product: makeFixture("uk-nodiscount", {
        name: "Monochrome Core Tee",
        price: 999,
        compareAtPrice: 1799, // Unverified MRP must be ignored!
        priceHistory: [{ price: 999, effectiveFrom: daysAgo(5) }],
      }),
    },
    {
      label: "Low Stock (Real Inventory <= 5)",
      testId: "uikit-card-lowstock",
      product: makeFixture("uk-lowstock", {
        name: "Concrete Capsule Heavy Tee",
        price: 1399,
        variants: [
          { id: "ls1", colorName: "Black", colorHex: "#0A0A0A", size: "M", stock: 2 },
          { id: "ls2", colorName: "Black", colorHex: "#0A0A0A", size: "L", stock: 1 },
          { id: "ls3", colorName: "Black", colorHex: "#0A0A0A", size: "XL", stock: 0 },
        ],
      }),
    },
    {
      label: "Sold Out",
      testId: "uikit-card-soldout",
      product: makeFixture("uk-soldout", {
        name: "19/19 Midnight Edition Tee",
        price: 1699,
        isLimitedDrop: true,
        variants: [
          { id: "so1", colorName: "Black", colorHex: "#0A0A0A", size: "S", stock: 0 },
          { id: "so2", colorName: "Black", colorHex: "#0A0A0A", size: "M", stock: 0 },
          { id: "so3", colorName: "Black", colorHex: "#0A0A0A", size: "L", stock: 0 },
        ],
      }),
    },
    {
      label: "Limited Drop Badge",
      testId: "uikit-card-limited",
      product: makeFixture("uk-limited", {
        name: "District Numbered Drop 01",
        isLimitedDrop: true,
      }),
    },
    {
      label: "New Arrival (<= 14 Days) + Custom",
      testId: "uikit-card-new",
      product: makeFixture("uk-new", {
        name: "Custom Studio Heavyweight Blank",
        productType: "CUSTOM",
        tags: "custom, oversized",
        createdAt: daysAgo(3),
      }),
    },
    {
      label: "Long Title & Single Image Only",
      testId: "uikit-card-long",
      product: makeFixture("uk-long", {
        name: "District19 Heavyweight 240 GSM Combed Cotton Dropped Shoulder Boxy Streetwear Graphic Edition Tee",
        images: [{ url: IMG_ALT, viewType: "front" }],
        variants: [{ id: "lg1", colorName: "Black", colorHex: "#0A0A0A", size: "L", stock: 18 }],
        isBestSeller: true,
      }),
    },
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-14">
        <SectionHeader
          eyebrow="Dev UI Kit · Excluded From Production"
          title="DESIGN SYSTEM & CARD STATES"
          subtitle="Reference sheet for black-theme tokens, buttons, chips, badges, headers, and product card edge cases."
          headingAs="h1"
        />

        {/* Buttons */}
        <section className="space-y-4">
          <h2 className="text-sm font-mono uppercase tracking-[0.08em] text-amber-400">
            Buttons (36 / 44 / 52px · 4px Radius)
          </h2>
          <div className="p-6 rounded-[8px] bg-[#111111] border border-white/10 flex flex-wrap items-center gap-4">
            <Button variant="primary" size="sm">Primary 36</Button>
            <Button variant="primary" size="md">
              Primary 44 <ArrowRight className="w-4 h-4 btn-arrow" />
            </Button>
            <Button variant="primary" size="lg">Primary 52</Button>
            <Button variant="secondary" size="md">Secondary Outline</Button>
            <Button variant="ghost" size="md">Ghost</Button>
            <Button variant="link">Link Button</Button>
            <Button variant="icon" size="icon" aria-label="Favorite"><Heart className="w-4 h-4" /></Button>
            <Button variant="primary" size="md" isLoading>Loading</Button>
            <Button variant="secondary" size="md" disabled>Disabled</Button>
          </div>
        </section>

        {/* Chips & Badges */}
        <section className="space-y-4">
          <h2 className="text-sm font-mono uppercase tracking-[0.08em] text-amber-400">
            Info Chips, Filter Chips & Badges
          </h2>
          <div className="p-6 rounded-[8px] bg-[#111111] border border-white/10 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <InfoChip icon={<Sparkles className="w-3.5 h-3.5" />}>Made to order</InfoChip>
              <InfoChip icon={<Truck className="w-3.5 h-3.5" />}>Free shipping over ₹500</InfoChip>
              <InfoChip icon={<ShieldCheck className="w-3.5 h-3.5" />}>240 GSM combed cotton</InfoChip>
              <InfoChip icon={<Scissors className="w-3.5 h-3.5" />}>Direct printing</InfoChip>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {["oversized", "graphic", "minimal", "limited"].map((slug) => (
                <FilterChip
                  key={slug}
                  selected={selectedFilter === slug}
                  onClick={() => setSelectedFilter(slug)}
                >
                  {slug.charAt(0).toUpperCase() + slug.slice(1)}
                </FilterChip>
              ))}
              <FilterChip disabled>Unavailable</FilterChip>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="discount">-27%</Badge>
              <Badge variant="low-stock">Only 3 left</Badge>
              <Badge variant="limited">Limited</Badge>
              <Badge variant="new">New</Badge>
              <Badge variant="bestseller">Bestseller</Badge>
              <Badge variant="soldout">Sold out</Badge>
            </div>
          </div>
        </section>

        {/* Card States Grid */}
        <section className="space-y-6">
          <h2 className="text-sm font-mono uppercase tracking-[0.08em] text-amber-400">
            Product Card States (Default + Skeleton)
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5">
            {cards.map((entry) => (
              <div key={entry.testId} data-testid={entry.testId} className="space-y-2 flex flex-col">
                <span className="text-[11px] font-mono text-[#A3A3A3] truncate">{entry.label}</span>
                <div className="flex-1">
                  <ProductCard product={entry.product} />
                </div>
              </div>
            ))}
            <div data-testid="uikit-card-skeleton" className="space-y-2 flex flex-col">
              <span className="text-[11px] font-mono text-[#A3A3A3]">Skeleton Shimmer State</span>
              <div className="flex-1">
                <ProductCardSkeleton />
              </div>
            </div>
          </div>
        </section>

        {/* Compact Card Variant */}
        <section className="space-y-4">
          <h2 className="text-sm font-mono uppercase tracking-[0.08em] text-amber-400">
            Compact Variant (Search & Drawer Suggestions)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-4">
            <ProductCard variant="compact" product={cards[0].product} />
            <ProductCard variant="compact" product={cards[1].product} />
            <ProductCardSkeleton variant="compact" />
          </div>
        </section>
      </div>
    </div>
  );
}
