"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, X, ChevronDown, Check } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";
import { FilterChip } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { SHOP_PRICE_RANGES } from "@/config/shop";
import { SHOP_SIZE_FILTER_OPTIONS } from "@/config/sizes";

const CATEGORIES = [
  { label: "All Silhouettes", value: "all" },
  { label: "Oversized Tees", value: "oversized" },
  { label: "Graphic Tees", value: "graphic-tees" },
  { label: "Minimal Tees", value: "minimal-tees" },
  { label: "Limited Drops", value: "limited-drops" },
  { label: "Regular Fit", value: "regular-fit" },
];

const COLORS = [
  { name: "all", label: "All Colors" },
  { name: "Black", label: "Obsidian Black", hex: "#0A0A0A" },
  { name: "White", label: "Off-White / White", hex: "#F7F7F5" },
  { name: "Charcoal", label: "Charcoal", hex: "#222222" },
  { name: "Grey", label: "Concrete Grey", hex: "#5A5A5A" },
  { name: "Olive", label: "Sage Olive", hex: "#4A5340" },
];

export interface ShopFiltersState {
  category: string;
  tag: string;
  size: string;
  color: string;
  price: string;
  sort: string;
  q: string;
  page?: number;
}

interface ShopCatalogClientProps {
  products: any[];
  filters: ShopFiltersState;
  pagination?: {
    page: number;
    totalPages: number;
    totalCount: number;
    limit: number;
  };
}

export function ShopCatalogClient({
  products,
  filters,
  pagination,
}: ShopCatalogClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const navigateWithFilters = (patch: Partial<ShopFiltersState>) => {
    const resetToFirstPage = patch.page === undefined;
    const next: ShopFiltersState = {
      ...filters,
      ...patch,
      page: resetToFirstPage ? 1 : patch.page,
    };
    const sp = new URLSearchParams();
    if (next.category && next.category !== "all") sp.set("category", next.category);
    if (next.tag && next.tag !== "all") sp.set("tag", next.tag);
    if (next.size && next.size !== "all") sp.set("size", next.size);
    if (next.color && next.color !== "all") sp.set("color", next.color);
    if (next.price && next.price !== "all") sp.set("price", next.price);
    if (next.sort && next.sort !== "featured") sp.set("sort", next.sort);
    if (next.q) sp.set("q", next.q);
    if (next.page && next.page > 1) sp.set("page", String(next.page));

    const qs = sp.toString();
    startTransition(() => {
      router.replace(`/shop${qs ? `?${qs}` : ""}`, { scroll: patch.page !== undefined });
    });
  };

  const resetFilters = () => {
    startTransition(() => {
      router.replace("/shop", { scroll: false });
    });
  };

  const hasActiveFilters =
    filters.category !== "all" ||
    filters.tag !== "all" ||
    filters.size !== "all" ||
    filters.color !== "all" ||
    filters.price !== "all" ||
    Boolean(filters.q);

  return (
    <div className="d19-container py-10 space-y-8">
      {/* Page Header */}
      <div className="border-b border-[#222222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Streetwear Catalog
        </span>
        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          SHOP ALL
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400">
          Find your everyday uniform. Available in multiple fabric weights and relaxed streetwear cuts.
        </p>
      </div>

      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-2">
        <button
          onClick={() => setIsMobileFilterOpen(true)}
          className="lg:hidden px-4 py-2.5 rounded-full bg-[#141414] border border-[#2a2a2a] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>FILTER & SORT</span>
          {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-amber-400" />}
        </button>

        <span className="text-xs font-mono text-neutral-400 uppercase">
          Showing <strong className="text-white">{products.length}</strong>
          {pagination && pagination.totalCount > products.length
            ? ` of ${pagination.totalCount}`
            : ""}{" "}
          pieces
          {isPending ? " · Updating..." : ""}
        </span>

        <div className="flex items-center gap-2">
          <label
            htmlFor="shop-sort-select"
            className="text-xs font-mono uppercase text-neutral-400 hidden sm:inline"
          >
            Sort by:
          </label>
          <div className="relative">
            <select
              id="shop-sort-select"
              aria-label="Sort products"
              value={filters.sort}
              onChange={(e) => navigateWithFilters({ sort: e.target.value })}
              className="appearance-none bg-[#141414] border border-[#2a2a2a] rounded-full text-white text-xs uppercase font-bold tracking-wider px-4 py-2.5 pr-8 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest Drops</option>
              <option value="bestseller">Best Selling</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Active Filter Pills */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <span className="text-[11px] font-mono text-neutral-500 uppercase mr-1">
            Active Filters:
          </span>
          {filters.category !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Category: {filters.category}</span>
              <button onClick={() => navigateWithFilters({ category: "all" })}>
                <X className="w-3 h-3 text-neutral-400 hover:text-white" />
              </button>
            </span>
          )}
          {filters.tag !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Tag: {filters.tag}</span>
              <button onClick={() => navigateWithFilters({ tag: "all" })}>
                <X className="w-3 h-3 text-neutral-400 hover:text-white" />
              </button>
            </span>
          )}
          {filters.size !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Size: {filters.size}</span>
              <button onClick={() => navigateWithFilters({ size: "all" })}>
                <X className="w-3 h-3 text-neutral-400 hover:text-white" />
              </button>
            </span>
          )}
          {filters.color !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Color: {filters.color}</span>
              <button onClick={() => navigateWithFilters({ color: "all" })}>
                <X className="w-3 h-3 text-neutral-400 hover:text-white" />
              </button>
            </span>
          )}
          {filters.price !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>
                Price: {SHOP_PRICE_RANGES.find((p) => p.value === filters.price)?.label}
              </span>
              <button onClick={() => navigateWithFilters({ price: "all" })}>
                <X className="w-3 h-3 text-neutral-400 hover:text-white" />
              </button>
            </span>
          )}
          {filters.q && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Search: {filters.q}</span>
              <button onClick={() => navigateWithFilters({ q: "" })}>
                <X className="w-3 h-3 text-neutral-400 hover:text-white" />
              </button>
            </span>
          )}
          <button
            onClick={resetFilters}
            className="text-[11px] font-bold uppercase tracking-wider text-amber-400 hover:underline ml-2"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Main Grid & Desktop Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="hidden lg:block lg:col-span-3 space-y-8 p-6 rounded-2xl bg-[#0E0E0E] border border-[#222222] sticky top-24">
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Category
            </h4>
            <div className="space-y-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => navigateWithFilters({ category: cat.value })}
                  className={`block w-full text-left text-xs uppercase font-bold tracking-wider py-1.5 transition-colors ${
                    filters.category === cat.value
                      ? "text-white pl-2 border-l-2 border-white"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#222]" />

          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Size
            </h4>
            <div className="grid grid-cols-4 gap-1.5">
              {SHOP_SIZE_FILTER_OPTIONS.map((sz) => (
                <FilterChip
                  key={sz}
                  selected={filters.size === sz}
                  onClick={() => navigateWithFilters({ size: sz })}
                  className="px-1 font-mono uppercase"
                >
                  {sz === "all" ? "ALL" : sz}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#222]" />

          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Color
            </h4>
            <div className="space-y-1.5">
              {COLORS.map((c) => (
                <button
                  key={c.name}
                  onClick={() => navigateWithFilters({ color: c.name })}
                  className={`flex items-center justify-between w-full text-left text-xs uppercase font-bold tracking-wider py-1.5 transition-colors ${
                    filters.color === c.name ? "text-white" : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {c.hex && (
                      <span
                        className="w-3 h-3 rounded-full border border-neutral-700"
                        style={{ backgroundColor: c.hex }}
                      />
                    )}
                    <span>{c.label}</span>
                  </div>
                  {filters.color === c.name && <Check className="w-3.5 h-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#222]" />

          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Price Range
            </h4>
            <div className="space-y-1.5">
              {SHOP_PRICE_RANGES.map((p) => (
                <button
                  key={p.value}
                  onClick={() => navigateWithFilters({ price: p.value })}
                  className={`block w-full text-left text-xs uppercase font-bold tracking-wider py-1.5 transition-colors ${
                    filters.price === p.value
                      ? "text-white pl-2 border-l-2 border-white"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9">
          {isPending ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 lg:gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-[#222] bg-[#0E0E0E] px-6 py-12 text-center rounded-2xl">
              <h2 className="text-sm font-bold uppercase tracking-wide text-white">
                {hasActiveFilters ? "No products match these filters" : "No products published yet"}
              </h2>
              <p className="mt-2 text-xs text-neutral-400">
                {hasActiveFilters
                  ? "Try another size or clear the filters to see all products."
                  : "Check back shortly for the next District19 drop."}
              </p>
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="mt-5 text-xs font-bold uppercase tracking-wider text-amber-400 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm px-2 py-1"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              <ProductGrid products={products} columns={3} prioritizeFirstFour />
              {pagination && pagination.totalPages > 1 && (
                <nav
                  aria-label="Catalog pagination"
                  className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#222222]"
                >
                  <span className="text-xs font-mono text-neutral-400">
                    Page <strong className="text-white">{pagination.page}</strong> of{" "}
                    <strong className="text-white">{pagination.totalPages}</strong> ({pagination.totalCount} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pagination.page <= 1 || isPending}
                      onClick={() => navigateWithFilters({ page: pagination.page - 1 })}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages || isPending}
                      onClick={() => navigateWithFilters({ page: pagination.page + 1 })}
                    >
                      Next
                    </Button>
                  </div>
                </nav>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {isMobileFilterOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="relative w-full max-w-sm bg-[#0E0E0E] h-full p-6 flex flex-col justify-between z-10 overflow-y-auto animate-fade-in border-r border-[#222] rounded-r-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#222]">
                <h3 className="text-sm font-black uppercase text-white">FILTERS & SORT</h3>
                <button onClick={() => setIsMobileFilterOpen(false)}>
                  <X className="w-5 h-5 text-neutral-400 hover:text-white" />
                </button>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-neutral-400">Category</h4>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      onClick={() => navigateWithFilters({ category: cat.value })}
                      className={`p-2 rounded-full text-xs uppercase font-bold border ${
                        filters.category === cat.value
                          ? "bg-white text-black border-white"
                          : "bg-[#141414] text-neutral-300 border-[#222]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-neutral-400">Size</h4>
                <div className="grid grid-cols-4 gap-2">
                  {SHOP_SIZE_FILTER_OPTIONS.map((sz) => (
                    <button
                      key={sz}
                      onClick={() => navigateWithFilters({ size: sz })}
                      className={`p-2 rounded-full text-xs font-mono font-bold uppercase border ${
                        filters.size === sz
                          ? "bg-white text-black border-white"
                          : "bg-[#141414] text-neutral-300 border-[#222]"
                      }`}
                    >
                      {sz === "all" ? "ALL" : sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-neutral-400">Color</h4>
                <div className="grid grid-cols-2 gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => navigateWithFilters({ color: c.name })}
                      className={`p-2 rounded-full text-xs uppercase font-bold border ${
                        filters.color === c.name
                          ? "bg-white text-black border-white"
                          : "bg-[#141414] text-neutral-300 border-[#222]"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-neutral-400">Price Range</h4>
                <div className="grid grid-cols-2 gap-2">
                  {SHOP_PRICE_RANGES.map((p) => (
                    <button
                      key={p.value}
                      onClick={() => navigateWithFilters({ price: p.value })}
                      className={`p-2 rounded-full text-xs uppercase font-bold border ${
                        filters.price === p.value
                          ? "bg-white text-black border-white"
                          : "bg-[#141414] text-neutral-300 border-[#222]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#222] space-y-2">
              <Button
                variant="primary"
                size="md"
                onClick={() => setIsMobileFilterOpen(false)}
                className="w-full"
              >
                APPLY FILTERS ({products.length} PIECES)
              </Button>
              <button
                onClick={() => {
                  resetFilters();
                  setIsMobileFilterOpen(false);
                }}
                className="w-full text-center text-xs uppercase font-mono text-neutral-400 hover:text-white py-2"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
