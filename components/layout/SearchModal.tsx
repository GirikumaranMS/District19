"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, X, ArrowRight, Loader2, TrendingUp, Clock, Flame } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { formatCurrency } from "@/lib/utils";

interface SearchResult {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number | null;
  priorPrice?: number | null;
  category?: { name: string; slug: string } | null;
  images: Array<{ url: string; alt?: string | null; viewType?: string }>;
  variants?: Array<{
    id: string;
    colorName: string;
    colorHex: string | null;
    size: string;
    stock: number;
    price?: number | null;
  }>;
}

const RECENT_STORAGE_KEY = "d19_recent_searches";
const DEFAULT_RECENT_TERMS = ["Oversized Tee", "Black Boxy", "280 GSM"];

const TRENDING_TERMS = [
  "Oversized",
  "Boxy Tee",
  "Heavyweight",
  "Street Code",
  "Graphic Tees",
  "Minimal",
  "Limited Drop",
];

const CATEGORY_CARDS = [
  {
    href: "/category/oversized",
    title: "Oversized",
    subtitle: "Relaxed boxy cuts",
    thumb: "/images/lookbook/type-bone.webp",
    accent: false,
  },
  {
    href: "/category/graphic-tees",
    title: "Graphic",
    subtitle: "Direct chest prints",
    thumb: "/images/lookbook/back-crest.webp",
    accent: false,
  },
  {
    href: "/category/minimal-tees",
    title: "Minimal",
    subtitle: "Clean staple blanks",
    thumb: "/images/lookbook/identity-charcoal.webp",
    accent: false,
  },
  {
    href: "/category/limited-drops",
    title: "Limited Drops",
    subtitle: "Numbered capsules",
    thumb: "/images/tee-boxy/front.webp",
    accent: true,
  },
];

export function SearchModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [popularProducts, setPopularProducts] = useState<SearchResult[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(DEFAULT_RECENT_TERMS);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number>(-1);

  const recordRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (popularProducts.length === 0) {
      fetch("/api/products?sort=bestseller&limit=4")
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data.products)) {
            setPopularProducts(data.products.slice(0, 4));
          }
        })
        .catch(() => undefined);
    }
  }, [popularProducts.length]);

  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, 5));
      }
    } catch {}
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setActiveIdx(-1);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(query)}&limit=6`);
        const data = await res.json();
        if (data.products) {
          setResults(data.products);
          setActiveIdx(-1);
        }
      } catch (err) {
        console.error("Search failed", err);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!isOpen) {
      document.body.style.overflow = "";
      setQuery("");
      setResults([]);
      setActiveIdx(-1);
      return;
    }

    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (results.length > 0 && activeIdx >= 0 && results[activeIdx]) {
      recordRecentSearch(query);
      onClose();
      router.push(`/product/${results[activeIdx].slug}`);
      return;
    }
    if (!query.trim() && activeIdx >= 0 && TRENDING_TERMS[activeIdx]) {
      const term = TRENDING_TERMS[activeIdx];
      recordRecentSearch(term);
      setQuery(term);
      setActiveIdx(-1);
      return;
    }
    if (query.trim()) {
      recordRecentSearch(query);
      onClose();
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const listLen = query.trim() ? results.length : TRENDING_TERMS.length;
    if (listLen === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % listLen);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? listLen - 1 : prev - 1));
    }
  };

  const clearRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, "[]");
    } catch {}
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search catalog"
      className="fixed inset-0 z-50 flex flex-col bg-[#050505]/[0.97] backdrop-blur-xl motion-safe:animate-fade-in"
    >
      {/* Shared Container Width Wrapper: Search Bar & All Lower Sections Align Edge-to-Edge */}
      <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto px-4 sm:px-8 py-5 sm:py-7 overflow-y-auto">
        <div className="space-y-3 pb-6 border-b border-white/10">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[#FBBF24]">
              SEARCH DISTRICT19 CATALOG
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="min-h-[36px] px-3 py-1.5 bg-[#161616] hover:bg-[#242424] text-[#F5F5F5] text-[11px] font-mono uppercase font-bold tracking-widest transition-colors border border-white/15 rounded-[4px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
            >
              ESC
            </button>
          </div>

          <form onSubmit={handleSubmit} className="w-full relative flex items-center" role="search">
            <Search className="w-5 h-5 text-[#A3A3A3] absolute left-4 pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search oversized boxy tees, heavyweight GSM, graphics..."
              aria-label="Search District19 products"
              autoComplete="off"
              className="w-full bg-[#111111] border border-white/15 rounded-[4px] pl-12 pr-11 py-3.5 text-[#F5F5F5] text-sm sm:text-base tracking-wide placeholder-[#A3A3A3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus:border-[#FBBF24] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 w-8 h-8 flex items-center justify-center text-[#D4D4D4] hover:text-white rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>

        {/* Discovery View (Empty Query) */}
        {!query && (
          <div className="pt-6 space-y-7">
            {/* Trending Chips (aligned to search bar width) */}
            <div className="space-y-3">
              <h4 className="text-xs uppercase font-mono font-bold tracking-widest text-[#A3A3A3] flex items-center gap-2">
                <TrendingUp className="w-3.5 h-3.5 text-[#FBBF24]" />
                <span>Trending</span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {TRENDING_TERMS.map((term, idx) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      recordRecentSearch(term);
                      setQuery(term);
                      inputRef.current?.focus();
                    }}
                    className={`min-h-[38px] px-3.5 py-2 text-xs uppercase tracking-wider font-bold border rounded-[4px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                      activeIdx === idx
                        ? "bg-[#FBBF24] text-[#0A0A0A] border-[#FBBF24]"
                        : "bg-[#141414] hover:border-[#FBBF24] text-[#F5F5F5] border-white/15"
                    }`}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            {/* Explore Categories with Blank Boxy Tee Thumbnails */}
            <div className="pt-6 border-t border-white/10 space-y-3">
              <h4 className="text-xs uppercase font-mono font-bold tracking-widest text-[#A3A3A3]">
                Explore Categories
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CATEGORY_CARDS.map((cat) => (
                  <Link
                    key={cat.href}
                    href={cat.href}
                    onClick={onClose}
                    className="group flex items-center gap-3 p-3 bg-[#111111] hover:bg-[#161616] hover:border-[#FBBF24] border border-white/10 rounded-[6px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                  >
                    <div className="relative w-11 h-12 rounded-[4px] bg-[#1D1D22] border border-white/10 overflow-hidden shrink-0 p-1">
                      <Image
                        src={cat.thumb}
                        alt={`${cat.title} boxy tee silhouette`}
                        fill
                        unoptimized
                        sizes="48px"
                        className="object-contain p-0.5"
                      />
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`block text-xs sm:text-sm font-black uppercase truncate ${
                          cat.accent ? "text-[#FBBF24]" : "text-[#F5F5F5]"
                        }`}
                      >
                        {cat.title}
                      </span>
                      <span className="block text-[11px] text-[#A3A3A3] truncate">
                        {cat.subtitle}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Recent Searches Row */}
            <div className="pt-6 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs uppercase font-mono font-bold tracking-widest text-[#A3A3A3] flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span>Recent searches</span>
                </h4>
                {recentSearches.length > 0 && (
                  <button
                    type="button"
                    onClick={clearRecent}
                    className="text-[11px] font-mono uppercase tracking-wider text-[#A3A3A3] hover:text-[#FBBF24] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded px-1"
                  >
                    Clear
                  </button>
                )}
              </div>
              {recentSearches.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        inputRef.current?.focus();
                      }}
                      className="px-3 py-1.5 bg-[#111111] hover:border-[#FBBF24] border border-white/10 rounded-[4px] text-xs font-mono text-[#D4D4D4] hover:text-[#F5F5F5] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-mono text-[#A3A3A3]">
                  Searches you run will appear here for quick access.
                </p>
              )}
            </div>

            {/* Popular Right Now (4 Product Cards) */}
            {popularProducts.length > 0 && (
              <div className="pt-6 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs uppercase font-mono font-bold tracking-widest text-[#A3A3A3] flex items-center gap-2">
                    <Flame className="w-3.5 h-3.5 text-[#FBBF24]" />
                    <span>Popular right now</span>
                  </h4>
                  <Link
                    href="/shop?sort=bestseller"
                    onClick={onClose}
                    className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#FBBF24] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded px-1"
                  >
                    Shop All →
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {popularProducts.map((item) => (
                    <Link
                      key={item.id}
                      href={`/product/${item.slug}`}
                      onClick={onClose}
                      className="group p-2.5 bg-[#111111] hover:bg-[#161616] border border-white/10 hover:border-[#FBBF24] rounded-[6px] space-y-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                    >
                      <div className="relative aspect-[4/5] w-full bg-[#0A0A0A] rounded-[4px] overflow-hidden border border-white/5">
                        <Image
                          src={item.images?.[0]?.url || "/images/tee-boxy/front.webp"}
                          alt={item.name}
                          fill
                          sizes="(max-width: 640px) 45vw, 200px"
                          className="object-cover group-hover:scale-[1.03] transition-transform duration-300 motion-reduce:transform-none"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold uppercase text-[#F5F5F5] line-clamp-1">
                          {item.name}
                        </p>
                        <p className="text-xs font-mono font-bold text-[#FBBF24] tabular-nums">
                          {formatCurrency(item.price)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-20 gap-3 text-[#D4D4D4]">
            <Loader2 className="w-6 h-6 animate-spin text-[#FBBF24]" />
            <span className="text-xs uppercase font-mono tracking-widest">Searching the district...</span>
          </div>
        )}

        {/* Empty Results State */}
        {!loading && query && results.length === 0 && (
          <div className="text-center py-20 space-y-3">
            <p className="text-lg font-black uppercase text-[#F5F5F5]">NO PIECES FOUND FOR &quot;{query}&quot;</p>
            <p className="text-xs text-[#A3A3A3] max-w-sm mx-auto">
              Check your spelling or explore our oversized boxy drops.
            </p>
          </div>
        )}

        {/* Live Search Results */}
        {!loading && results.length > 0 && (
          <div className="pt-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase font-mono tracking-widest text-[#D4D4D4]">
                Found {results.length} pieces
              </span>
              <button
                type="button"
                onClick={handleSubmit}
                className="text-xs font-bold uppercase tracking-wider text-[#FBBF24] hover:underline flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded px-1"
              >
                <span>View All Results</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-4">
              {results.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  variant="compact"
                  product={{
                    ...product,
                    variants: product.variants || [],
                  }}
                  onNavigate={() => {
                    recordRecentSearch(query);
                    onClose();
                  }}
                  className={
                    activeIdx === idx
                      ? "border-[#FBBF24] bg-[#161616]"
                      : undefined
                  }
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
