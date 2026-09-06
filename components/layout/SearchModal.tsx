"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, X, ArrowRight, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface SearchResult {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  category?: { name: string; slug: string };
  images: Array<{ url: string; alt?: string }>;
}

export function SearchModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  const popularSearches = [
    "Oversized",
    "Heavyweight",
    "Street Code",
    "Graphic Tees",
    "Acid Wash",
    "Minimal",
    "Limited Drop",
  ];

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(query)}&limit=6`);
        const data = await res.json();
        if (data.products) {
          setResults(data.products);
        }
      } catch (err) {
        console.error("Search failed", err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
      setQuery("");
      setResults([]);
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onClose();
      router.push(`/search?q=${encodeURIComponent(query)}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-lg animate-fade-in">
      {/* Search Header Bar */}
      <div className="border-b border-[#222222] px-4 sm:px-8 py-6">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <form onSubmit={handleSubmit} className="flex-1 relative flex items-center">
            <Search className="w-6 h-6 text-neutral-400 absolute left-4" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="SEARCH DISTRICT19 (E.G. OVERSIZED, HEAVYWEIGHT, GRAPHIC)..."
              autoFocus
              className="w-full bg-[#141414] border border-[#2a2a2a] pl-14 pr-12 py-4 text-white text-base sm:text-lg uppercase tracking-wider placeholder-neutral-500 focus:outline-none focus:border-white transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-4 text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </form>
          <button
            onClick={onClose}
            className="px-4 py-3 bg-[#1c1c1c] hover:bg-[#282828] text-neutral-300 hover:text-white text-xs uppercase font-bold tracking-widest transition-colors border border-[#333]"
          >
            ESC
          </button>
        </div>
      </div>

      {/* Search Content Body */}
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 overflow-y-auto">
        {!query && (
          <div className="space-y-6">
            <h4 className="text-xs uppercase font-mono font-bold tracking-widest text-neutral-500">
              Popular Searches
            </h4>
            <div className="flex flex-wrap gap-2">
              {popularSearches.map((term) => (
                <button
                  key={term}
                  onClick={() => setQuery(term)}
                  className="px-3.5 py-2 bg-[#161616] hover:bg-white hover:text-black text-neutral-300 text-xs uppercase tracking-wider font-bold border border-[#262626] transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>

            <div className="pt-8 border-t border-[#222222]">
              <h4 className="text-xs uppercase font-mono font-bold tracking-widest text-neutral-500 mb-4">
                Explore Categories
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Link
                  href="/category/oversized"
                  onClick={onClose}
                  className="p-4 bg-[#141414] hover:border-neutral-500 border border-[#262626] transition-colors"
                >
                  <span className="block text-sm font-black uppercase text-white">Oversized</span>
                  <span className="text-[11px] text-neutral-500">Relaxed boxy cuts</span>
                </Link>
                <Link
                  href="/category/graphic-tees"
                  onClick={onClose}
                  className="p-4 bg-[#141414] hover:border-neutral-500 border border-[#262626] transition-colors"
                >
                  <span className="block text-sm font-black uppercase text-white">Graphic</span>
                  <span className="text-[11px] text-neutral-500">Brutalist prints</span>
                </Link>
                <Link
                  href="/category/minimal-tees"
                  onClick={onClose}
                  className="p-4 bg-[#141414] hover:border-neutral-500 border border-[#262626] transition-colors"
                >
                  <span className="block text-sm font-black uppercase text-white">Minimal</span>
                  <span className="text-[11px] text-neutral-500">Clean staples</span>
                </Link>
                <Link
                  href="/category/limited-drops"
                  onClick={onClose}
                  className="p-4 bg-[#141414] hover:border-neutral-500 border border-[#262626] transition-colors"
                >
                  <span className="block text-sm font-black uppercase text-red-400">Limited Drops</span>
                  <span className="text-[11px] text-neutral-500">Numbered capsules</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-20 gap-3 text-neutral-400">
            <Loader2 className="w-6 h-6 animate-spin text-white" />
            <span className="text-xs uppercase tracking-widest">Searching the district...</span>
          </div>
        )}

        {!loading && query && results.length === 0 && (
          <div className="text-center py-20 space-y-3">
            <p className="text-lg font-black uppercase text-white">NO PIECES FOUND FOR &quot;{query}&quot;</p>
            <p className="text-xs text-neutral-400 max-w-sm mx-auto">
              Check your spelling or explore our staple collections.
            </p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase font-mono tracking-widest text-neutral-400">
                Found {results.length} pieces
              </span>
              <button
                onClick={handleSubmit}
                className="text-xs font-bold uppercase tracking-wider text-white hover:underline flex items-center gap-1"
              >
                <span>View All Results</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  onClick={onClose}
                  className="group flex gap-3 p-2.5 bg-[#121212] border border-[#222222] hover:border-neutral-600 transition-colors"
                >
                  <div className="relative w-20 aspect-[4/5] bg-neutral-900 overflow-hidden flex-shrink-0">
                    <Image
                      src={product.images[0]?.url || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&q=80"}
                      alt={product.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform"
                      sizes="80px"
                    />
                  </div>
                  <div className="flex flex-col justify-center space-y-1">
                    {product.category && (
                      <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-500">
                        {product.category.name}
                      </span>
                    )}
                    <h5 className="text-xs font-bold uppercase text-white group-hover:text-neutral-300 line-clamp-2">
                      {product.name}
                    </h5>
                    <div className="flex items-center gap-2 text-xs font-mono font-bold">
                      <span className="text-white">{formatCurrency(product.price)}</span>
                      {product.compareAtPrice && (
                        <span className="text-neutral-500 line-through text-[11px]">
                          {formatCurrency(product.compareAtPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
