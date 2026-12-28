import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/products/ProductCard";
import { Button } from "@/components/ui/button";
import { catalogApi } from "@/services/api";
import { PRODUCT_SIZES } from "@/types/domain";

const PRICE_OPTIONS = [
  { label: "All Prices", value: "all" },
  { label: "Under ₹1,000", value: "0-999", min: 0, max: 999 },
  { label: "₹1,000 – ₹1,500", value: "1000-1500", min: 1000, max: 1500 },
  { label: "Above ₹1,500", value: "1501+", min: 1501, max: 50000 },
];

export function ShopPage() {
  const { slug: collectionSlug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [productType, setProductType] = useState(searchParams.get("productType") || "all");
  const [size, setSize] = useState(searchParams.get("size") || "all");
  const [color, setColor] = useState(searchParams.get("color") || "all");
  const [priceKey, setPriceKey] = useState("all");
  const [sort, setSort] = useState(searchParams.get("sort") || "featured");
  const [page, setPage] = useState(1);

  const selectedPrice = useMemo(
    () => PRICE_OPTIONS.find((p) => p.value === priceKey),
    [priceKey]
  );

  const { data: catRes } = useQuery({
    queryKey: ["categories"],
    queryFn: () => catalogApi.listCategories(),
    retry: false,
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      "shop-products",
      collectionSlug,
      search,
      category,
      productType,
      size,
      color,
      priceKey,
      sort,
      page,
    ],
    queryFn: () =>
      catalogApi.listProducts({
        page,
        limit: 12,
        collection: collectionSlug,
        search: search.trim() || undefined,
        category,
        productType,
        size,
        color,
        minPrice: selectedPrice?.min,
        maxPrice: selectedPrice?.max,
        sort,
      }),
    retry: false,
  });

  const products = data?.data || [];
  const totalPages = Number(data?.meta?.totalPages || 1);
  const categories = catRes?.data.categories || [];

  const clearFilters = () => {
    setSearch("");
    setCategory("all");
    setProductType("all");
    setSize("all");
    setColor("all");
    setPriceKey("all");
    setSort("featured");
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="d19-container py-10 space-y-8">
      <div className="border-b border-white/10 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-400">
            {collectionSlug ? "COLLECTION ARCHIVE" : "DISTRICT19 CATALOG"}
          </span>
          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
            {collectionSlug ? collectionSlug.replace(/-/g, " ") : "Shop All Streetwear"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Search tees, SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-10 pl-9 pr-3 rounded-md bg-[#111111] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md bg-[#111111] border border-white/15 px-3 text-xs text-white"
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest Drops</option>
            <option value="bestseller">Best Sellers</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Filters Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-xl border border-white/10 bg-[#111111]">
        <label className="space-y-1 text-[11px] font-mono text-[#A3A3A3]">
          <span className="flex items-center gap-1 uppercase">
            <SlidersHorizontal className="w-3 h-3" /> Category
          </span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 rounded bg-[#0A0A0A] border border-white/15 px-2.5 text-xs text-white"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-[11px] font-mono text-[#A3A3A3]">
          <span className="uppercase">Product Type</span>
          <select
            value={productType}
            onChange={(e) => {
              setProductType(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 rounded bg-[#0A0A0A] border border-white/15 px-2.5 text-xs text-white"
          >
            <option value="all">All (Ready &amp; Custom)</option>
            <option value="READY_MADE">Ready-Made</option>
            <option value="CUSTOMIZABLE">Customizable Blanks</option>
          </select>
        </label>

        <label className="space-y-1 text-[11px] font-mono text-[#A3A3A3]">
          <span className="uppercase">Size</span>
          <select
            value={size}
            onChange={(e) => {
              setSize(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 rounded bg-[#0A0A0A] border border-white/15 px-2.5 text-xs text-white"
          >
            <option value="all">All Sizes</option>
            {PRODUCT_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-[11px] font-mono text-[#A3A3A3]">
          <span className="uppercase">Colour</span>
          <select
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 rounded bg-[#0A0A0A] border border-white/15 px-2.5 text-xs text-white"
          >
            <option value="all">All Colours</option>
            <option value="Black">Obsidian Black</option>
            <option value="White">Vintage White</option>
            <option value="Olive">Sage Olive</option>
            <option value="Grey">Concrete Grey</option>
          </select>
        </label>

        <label className="space-y-1 text-[11px] font-mono text-[#A3A3A3]">
          <span className="uppercase">Price Range</span>
          <select
            value={priceKey}
            onChange={(e) => {
              setPriceKey(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 rounded bg-[#0A0A0A] border border-white/15 px-2.5 text-xs text-white"
          >
            {PRICE_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Results Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div
              key={i}
              className="aspect-[4/5] rounded-xl bg-[#111111] border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="p-8 rounded-xl border border-white/10 bg-[#111111] text-center space-y-3">
          <p className="text-sm text-neutral-300">Failed to load products from the backend API.</p>
          <Button variant="secondary" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="p-10 rounded-xl border border-white/10 bg-[#111111] text-center space-y-3">
          <p className="text-sm text-[#A3A3A3]">No products match your current filter criteria.</p>
          <Button variant="secondary" size="sm" onClick={clearFilters}>
            <X className="w-3.5 h-3.5" /> Reset Filters
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-mono text-neutral-400">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default ShopPage;
