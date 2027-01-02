"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, ArrowUpDown, ArrowUp, X, ChevronDown, Check } from "lucide-react";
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

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest Drops" },
  { value: "bestseller", label: "Best Selling" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

type FilterTabKey = "category" | "size" | "color" | "price";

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
  const [isMobileSortOpen, setIsMobileSortOpen] = useState(false);
  const [activeFilterTab, setActiveFilterTab] = useState<FilterTabKey>("category");
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === filters.sort)?.label || "Featured";

  const activeFilterCount = [
    filters.category !== "all",
    filters.tag !== "all",
    filters.size !== "all",
    filters.color !== "all",
    filters.price !== "all",
    Boolean(filters.q),
  ].filter(Boolean).length;

  return (
    <div className="d19-container py-6 sm:py-10 pb-28 lg:pb-10 space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="border-b border-[#222222] pb-5 sm:pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Streetwear Catalog
        </span>
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-5xl font-black uppercase tracking-tight text-white">
            SHOP ALL
          </h1>
          <span className="lg:hidden text-xs font-mono text-neutral-400">
            {pagination?.totalCount ?? products.length} pieces
          </span>
        </div>
        <p className="text-xs sm:text-sm text-neutral-400">
          Find your everyday uniform. Available in multiple fabric weights and relaxed streetwear cuts.
        </p>
      </div>

      {/* Mobile Horizontal Quick-Category Strip (matches reference category pills row) */}
      <div className="lg:hidden -mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 w-max pb-1">
          {CATEGORIES.map((cat) => {
            const active = filters.category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => navigateWithFilters({ category: cat.value })}
                className={`px-3.5 py-2 rounded-full text-xs font-bold uppercase tracking-wider border whitespace-nowrap transition-colors ${
                  active
                    ? "bg-amber-400 text-[#0A0A0A] border-amber-400"
                    : "bg-[#141414] text-neutral-300 border-white/15 hover:border-white/30"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Control Bar (mobile uses sticky bottom FILTERS | SORT BY pill) */}
      <div className="hidden lg:flex flex-wrap items-center justify-between gap-4 pb-2">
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
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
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
            <div className="space-y-6 lg:space-y-5">
              <ProductGrid products={products.slice(0, 6)} columns={3} prioritizeFirstFour />

              {products.length > 6 && (
                <>
                  {/* Inline "Filter By Color" quick strip on mobile after row 3 (2-col) */}
                  <div className="lg:hidden rounded-2xl bg-[#141414] border border-white/10 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      <span>Filter By Color</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {COLORS.filter((c) => c.name !== "all").map((c) => {
                        const isSelected = filters.color === c.name;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() =>
                              navigateWithFilters({ color: isSelected ? "all" : c.name })
                            }
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
                              isSelected
                                ? "bg-amber-400 text-[#0A0A0A] border-amber-400 font-bold"
                                : "bg-[#0E0E0E] text-neutral-200 border-white/15 hover:border-white/35"
                            }`}
                          >
                            {c.hex && (
                              <span
                                className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                                style={{ backgroundColor: c.hex }}
                              />
                            )}
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFilterTab("color");
                          setIsMobileFilterOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-white/15 bg-[#0E0E0E] text-xs font-medium text-neutral-300"
                      >
                        + More
                      </button>
                    </div>
                  </div>

                  <ProductGrid products={products.slice(6)} columns={3} />
                </>
              )}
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

      {/* Back to top circular button on mobile */}
      {showBackToTop && !isMobileFilterOpen && !isMobileSortOpen && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll back to top"
          className="lg:hidden fixed bottom-20 left-3 z-40 w-10 h-10 rounded-full bg-[#161616]/95 border border-white/20 text-white shadow-xl backdrop-blur-md flex items-center justify-center active:scale-95 transition-transform"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Mobile Sticky Bottom Pill: FILTERS | SORT BY */}
      <div
        data-testid="mobile-shop-bottom-bar"
        className="lg:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[400px]"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center rounded-full bg-[#141414]/95 border border-white/20 shadow-2xl backdrop-blur-md px-2 py-1.5">
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className="flex items-center justify-center gap-2 py-2 px-3 rounded-full text-xs font-extrabold uppercase tracking-wider text-white active:bg-white/10"
          >
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            <span>FILTERS</span>
            {activeFilterCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-[#0A0A0A] text-[10px] font-black flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="w-px h-6 bg-white/15" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setIsMobileSortOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-3 rounded-full text-white active:bg-white/10"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
              <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" />
              <span>SORT BY</span>
            </span>
            <span className="text-[10px] text-neutral-400 truncate max-w-[130px]">
              {activeSortLabel}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Two-Pane Split Filters Drawer (matches reference FILTERS screen) */}
      {isMobileFilterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
          className="lg:hidden fixed inset-0 z-50 flex flex-col bg-[#0A0A0A]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
            <h3 className="text-lg font-black uppercase tracking-tight text-white">FILTERS</h3>
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(false)}
              aria-label="Close filters"
              className="w-10 h-10 rounded-full border border-white/15 bg-[#141414] flex items-center justify-center text-white hover:border-white/30"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Two-pane body: Category tabs left (36%), options right (64%) */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <nav
              aria-label="Filter groups"
              className="w-[36%] bg-[#121212] border-r border-white/10 overflow-y-auto py-2"
            >
              {(
                [
                  { id: "category", label: "Category" },
                  { id: "size", label: "Size" },
                  { id: "color", label: "Colour" },
                  { id: "price", label: "Price" },
                ] as const
              ).map((tab) => {
                const isActive = activeFilterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilterTab(tab.id)}
                    className={`w-full text-left px-4 py-3.5 text-sm font-medium transition-colors border-l-2 ${
                      isActive
                        ? "bg-[#0A0A0A] text-white font-bold border-amber-400"
                        : "text-neutral-400 border-transparent hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {activeFilterTab === "category" &&
                CATEGORIES.map((cat) => {
                  const selected = filters.category === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => navigateWithFilters({ category: cat.value })}
                      className="w-full flex items-center gap-3 py-2.5 px-2 rounded-xl text-left text-sm text-white hover:bg-white/5"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selected ? "border-amber-400 bg-amber-400" : "border-white/30"
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#0A0A0A]" />}
                      </span>
                      <span className={selected ? "font-bold text-white" : "text-neutral-300"}>
                        {cat.label}
                      </span>
                    </button>
                  );
                })}

              {activeFilterTab === "size" && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {SHOP_SIZE_FILTER_OPTIONS.map((sz) => {
                    const selected = filters.size === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => navigateWithFilters({ size: sz })}
                        className={`py-3 px-3 rounded-full text-xs font-mono font-bold uppercase border transition-colors ${
                          selected
                            ? "bg-amber-400 text-[#0A0A0A] border-amber-400"
                            : "bg-[#141414] text-neutral-300 border-white/15"
                        }`}
                      >
                        {sz === "all" ? "ALL" : sz}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeFilterTab === "color" &&
                COLORS.map((c) => {
                  const selected = filters.color === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => navigateWithFilters({ color: c.name })}
                      className="w-full flex items-center gap-3 py-2.5 px-2 rounded-xl text-left text-sm text-white hover:bg-white/5"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selected ? "border-amber-400 bg-amber-400" : "border-white/30"
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#0A0A0A]" />}
                      </span>
                      {c.hex && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                      )}
                      <span className={selected ? "font-bold text-white" : "text-neutral-300"}>
                        {c.label}
                      </span>
                    </button>
                  );
                })}

              {activeFilterTab === "price" &&
                SHOP_PRICE_RANGES.map((p) => {
                  const selected = filters.price === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => navigateWithFilters({ price: p.value })}
                      className="w-full flex items-center gap-3 py-2.5 px-2 rounded-xl text-left text-sm text-white hover:bg-white/5"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selected ? "border-amber-400 bg-amber-400" : "border-white/30"
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#0A0A0A]" />}
                      </span>
                      <span className={selected ? "font-bold text-white" : "text-neutral-300"}>
                        {p.label}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="grid grid-cols-2 gap-3 p-4 border-t border-white/10 bg-[#0E0E0E] shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => {
                resetFilters();
              }}
              className="h-12 rounded-full border border-white/20 bg-transparent text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white"
            >
              CLEAR ALL
            </button>
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(false)}
              className="h-12 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] text-xs font-extrabold uppercase tracking-wider"
            >
              SHOW {pagination?.totalCount ?? products.length} PIECES
            </button>
          </div>
        </div>
      )}

      {/* Mobile SORT BY Bottom Sheet (matches reference SORT BY drawer) */}
      {isMobileSortOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sort products"
          className="lg:hidden fixed inset-0 z-50 flex items-end"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsMobileSortOpen(false)}
          />
          <div className="relative z-10 w-full rounded-t-3xl bg-[#111111] border-t border-white/15 px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2" aria-hidden="true" />
            <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-neutral-400 pb-1">
              SORT BY
            </p>
            <div className="space-y-1">
              {SORT_OPTIONS.map((opt) => {
                const selected = filters.sort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      navigateWithFilters({ sort: opt.value });
                      setIsMobileSortOpen(false);
                    }}
                    className="w-full flex items-center justify-between py-3 text-left text-sm text-white hover:bg-white/5 rounded-xl px-2 transition-colors"
                  >
                    <span className={selected ? "font-bold text-white" : "text-neutral-300"}>
                      {opt.label}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected ? "border-amber-400 bg-amber-400" : "border-white/30"
                      }`}
                    >
                      {selected && <span className="w-2 h-2 rounded-full bg-[#0A0A0A]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
