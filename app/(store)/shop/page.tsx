"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { SlidersHorizontal, X, ChevronDown, Check } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Button } from "@/components/ui/Button";

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Filters State
  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get("category") || "all"
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    searchParams.get("size") || "all"
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    searchParams.get("color") || "all"
  );
  const [selectedPriceRange, setSelectedPriceRange] = useState<string>(
    searchParams.get("price") || "all"
  );
  const [sortOption, setSortOption] = useState<string>(
    searchParams.get("sort") || "featured"
  );

  const categories = [
    { label: "All Silhouettes", value: "all" },
    { label: "Oversized Tees", value: "oversized" },
    { label: "Graphic Tees", value: "graphic-tees" },
    { label: "Minimal Tees", value: "minimal-tees" },
    { label: "Limited Drops", value: "limited-drops" },
    { label: "Regular Fit", value: "regular-fit" },
  ];

  const sizes = ["all", "XS", "S", "M", "L", "XL", "XXL"];
  const colors = [
    { name: "all", label: "All Colors" },
    { name: "Black", label: "Obsidian Black", hex: "#0A0A0A" },
    { name: "White", label: "Off-White / White", hex: "#F7F7F5" },
    { name: "Charcoal", label: "Charcoal", hex: "#222222" },
    { name: "Grey", label: "Concrete Grey", hex: "#5A5A5A" },
    { name: "Olive", label: "Sage Olive", hex: "#4A5340" },
  ];

  const priceRanges = [
    { label: "All Prices", value: "all" },
    { label: "Under ₹1,000", value: "under-1000", min: 0, max: 1000 },
    { label: "₹1,000 – ₹1,500", value: "1000-1500", min: 1000, max: 1500 },
    { label: "Above ₹1,500", value: "above-1500", min: 1500, max: 99999 },
  ];

  // Fetch products based on filters
  useEffect(() => {
    async function fetchCatalog() {
      setLoading(true);
      try {
        let url = `/api/products?sort=${sortOption}&limit=40`;
        if (selectedCategory !== "all") url += `&category=${selectedCategory}`;
        if (selectedSize !== "all") url += `&size=${selectedSize}`;
        if (selectedColor !== "all") url += `&color=${selectedColor}`;

        const priceObj = priceRanges.find((p) => p.value === selectedPriceRange);
        if (priceObj && priceObj.value !== "all") {
          if (priceObj.min !== undefined) url += `&minPrice=${priceObj.min}`;
          if (priceObj.max !== undefined) url += `&maxPrice=${priceObj.max}`;
        }

        const res = await fetch(url);
        const data = await res.json();
        if (data.products) {
          setProducts(data.products);
        }
      } catch (err) {
        console.error("Failed to load products", err);
      } finally {
        setLoading(false);
      }
    }

    fetchCatalog();
  }, [selectedCategory, selectedSize, selectedColor, selectedPriceRange, sortOption]);

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedSize("all");
    setSelectedColor("all");
    setSelectedPriceRange("all");
    setSortOption("featured");
  };

  const hasActiveFilters =
    selectedCategory !== "all" ||
    selectedSize !== "all" ||
    selectedColor !== "all" ||
    selectedPriceRange !== "all";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Page Header */}
      <div className="border-b border-[#222222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Streetwear Catalog
        </span>
        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          SHOP ALL
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400">
          Find your everyday uniform. Built with 240+ GSM heavyweight combed cotton.
        </p>
      </div>

      {/* Control Bar: Mobile trigger & Sort Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-2">
        {/* Mobile Filter Trigger */}
        <button
          onClick={() => setIsMobileFilterOpen(true)}
          className="lg:hidden px-4 py-2.5 bg-[#141414] border border-[#2a2a2a] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>FILTER & SORT</span>
          {hasActiveFilters && (
            <span className="w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>

        {/* Item Counter */}
        <span className="text-xs font-mono text-neutral-400 uppercase">
          Showing <strong className="text-white">{products.length}</strong> pieces
        </span>

        {/* Sort Select */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-mono uppercase text-neutral-400 hidden sm:inline">
            Sort by:
          </label>
          <div className="relative">
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="appearance-none bg-[#141414] border border-[#2a2a2a] text-white text-xs uppercase font-bold tracking-wider px-4 py-2.5 pr-8 focus:outline-none focus:border-white cursor-pointer"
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
          {selectedCategory !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Category: {selectedCategory}</span>
              <button onClick={() => setSelectedCategory("all")}><X className="w-3 h-3 text-neutral-400 hover:text-white" /></button>
            </span>
          )}
          {selectedSize !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Size: {selectedSize}</span>
              <button onClick={() => setSelectedSize("all")}><X className="w-3 h-3 text-neutral-400 hover:text-white" /></button>
            </span>
          )}
          {selectedColor !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Color: {selectedColor}</span>
              <button onClick={() => setSelectedColor("all")}><X className="w-3 h-3 text-neutral-400 hover:text-white" /></button>
            </span>
          )}
          {selectedPriceRange !== "all" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#181818] border border-[#333] text-[11px] font-mono text-white">
              <span>Price: {priceRanges.find(p => p.value === selectedPriceRange)?.label}</span>
              <button onClick={() => setSelectedPriceRange("all")}><X className="w-3 h-3 text-neutral-400 hover:text-white" /></button>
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

      {/* Main Grid & Desktop Sidebar Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar (3 cols) */}
        <aside className="hidden lg:block lg:col-span-3 space-y-8 p-6 bg-[#0E0E0E] border border-[#222222] sticky top-24">
          {/* Category Filter */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Category
            </h4>
            <div className="space-y-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`block w-full text-left text-xs uppercase font-bold tracking-wider py-1.5 transition-colors ${
                    selectedCategory === cat.value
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

          {/* Size Filter */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Size
            </h4>
            <div className="grid grid-cols-4 gap-1.5">
              {sizes.map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`py-2 text-[11px] font-mono font-bold uppercase border transition-colors ${
                    selectedSize === sz
                      ? "bg-white text-black border-white"
                      : "bg-[#141414] hover:bg-[#202020] text-neutral-300 border-[#2a2a2a]"
                  }`}
                >
                  {sz === "all" ? "ALL" : sz}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#222]" />

          {/* Color Filter */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Color
            </h4>
            <div className="space-y-1.5">
              {colors.map((c) => (
                <button
                  key={c.name}
                  onClick={() => setSelectedColor(c.name)}
                  className={`flex items-center justify-between w-full text-left text-xs uppercase font-bold tracking-wider py-1.5 transition-colors ${
                    selectedColor === c.name ? "text-white" : "text-neutral-400 hover:text-neutral-200"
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
                  {selectedColor === c.name && <Check className="w-3.5 h-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#222]" />

          {/* Price Range Filter */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Price Range
            </h4>
            <div className="space-y-1.5">
              {priceRanges.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setSelectedPriceRange(p.value)}
                  className={`block w-full text-left text-xs uppercase font-bold tracking-wider py-1.5 transition-colors ${
                    selectedPriceRange === p.value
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

        {/* Products Grid (9 cols) */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="space-y-4">
                  <div className="w-full aspect-[4/5] bg-neutral-900" />
                  <div className="h-4 bg-neutral-900 w-3/4" />
                  <div className="h-4 bg-neutral-900 w-1/3" />
                </div>
              ))}
            </div>
          ) : (
            <ProductGrid products={products} columns={3} />
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer Modal */}
      {isMobileFilterOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="relative w-full max-w-sm bg-[#0E0E0E] h-full p-6 flex flex-col justify-between z-10 overflow-y-auto animate-fade-in border-r border-[#222]">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#222]">
                <h3 className="text-sm font-black uppercase text-white">FILTERS & SORT</h3>
                <button onClick={() => setIsMobileFilterOpen(false)}>
                  <X className="w-5 h-5 text-neutral-400 hover:text-white" />
                </button>
              </div>

              {/* Category */}
              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-neutral-400">Category</h4>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.value}
                      onClick={() => setSelectedCategory(cat.value)}
                      className={`p-2 text-xs uppercase font-bold border ${
                        selectedCategory === cat.value ? "bg-white text-black border-white" : "bg-[#141414] text-neutral-300 border-[#222]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Size */}
              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold uppercase text-neutral-400">Size</h4>
                <div className="grid grid-cols-4 gap-2">
                  {sizes.map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setSelectedSize(sz)}
                      className={`p-2 text-xs font-mono font-bold uppercase border ${
                        selectedSize === sz ? "bg-white text-black border-white" : "bg-[#141414] text-neutral-300 border-[#222]"
                      }`}
                    >
                      {sz === "all" ? "ALL" : sz}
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
                onClick={resetFilters}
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

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-white font-mono">LOADING CATALOG...</div>}>
      <ShopContent />
    </Suspense>
  );
}
