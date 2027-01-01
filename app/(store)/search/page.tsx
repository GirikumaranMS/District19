"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, LayoutGrid, List } from "lucide-react";
import { trackStoreEvent } from "@/lib/analytics/client";
import {
  filterIndexedProducts,
  getCachedSearchIndex,
  loadSearchIndex,
  type IndexedProduct,
} from "@/lib/search/client-index";
import {
  SearchProductCard,
  type SearchViewStyle,
} from "@/components/search/SearchProductCard";

function SearchPageContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q") || "";

  const cachedIndex = getCachedSearchIndex();
  const [indexItems, setIndexItems] = useState<IndexedProduct[] | null>(
    cachedIndex?.items || null
  );
  const [fallbackProducts, setFallbackProducts] = useState<IndexedProduct[]>([]);
  const [loading, setLoading] = useState(!cachedIndex);
  const [viewStyle, setViewStyle] = useState<SearchViewStyle>("showcase");

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function runSearch() {
      const cached = getCachedSearchIndex();
      if (cached) {
        setIndexItems(cached.items);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [indexResult, directResult] = await Promise.allSettled([
          loadSearchIndex(false),
          fetch(
            `/api/products?search=${encodeURIComponent(query)}&limit=60&lite=1`,
            { signal: controller.signal }
          ).then((r) => r.json()),
        ]);

        if (cancelled) return;

        if (indexResult.status === "fulfilled" && indexResult.value?.items) {
          setIndexItems(indexResult.value.items);
        } else if (
          directResult.status === "fulfilled" &&
          Array.isArray(directResult.value?.products)
        ) {
          setFallbackProducts(directResult.value.products);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          console.error("Search failed", err);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void runSearch();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [query]);

  const products = useMemo(() => {
    if (indexItems) {
      if (!query.trim()) return indexItems;
      return filterIndexedProducts(indexItems, query, 160);
    }
    return fallbackProducts;
  }, [indexItems, fallbackProducts, query]);

  const lastTrackedSearchRef = useRef<string>("");
  useEffect(() => {
    const cleanQ = query.trim();
    if (loading || cleanQ.length < 2) return;
    const key = `${cleanQ.toLowerCase()}::${products.length}`;
    if (lastTrackedSearchRef.current === key) return;
    lastTrackedSearchRef.current = key;
    trackStoreEvent({
      eventType: "SEARCH",
      searchQuery: cleanQ,
      resultCount: products.length,
    });
  }, [query, loading, products.length]);

  return (
    <div className="d19-container py-8 sm:py-10 space-y-8">
      {/* Header + View Mode Controls */}
      <div className="border-b border-[#222222] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-[#FBBF24]">
            Search Results
          </span>
          <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1 break-words">
            {query ? `RESULTS FOR "${query}"` : "ALL PRODUCTS"}
          </h1>
          <p className="text-xs font-mono text-neutral-400 mt-1">
            Found {products.length} matching streetwear {products.length === 1 ? "piece" : "pieces"}
          </p>
        </div>

        <div
          role="group"
          aria-label="Search results layout"
          className="inline-flex items-center self-start sm:self-auto p-1 rounded-[6px] bg-[#111111] border border-white/10"
        >
          <button
            type="button"
            onClick={() => setViewStyle("showcase")}
            aria-pressed={viewStyle === "showcase"}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-mono uppercase tracking-wider transition-colors ${
              viewStyle === "showcase"
                ? "bg-[#FBBF24] text-[#0A0A0A] font-bold"
                : "text-[#A3A3A3] hover:text-white"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Card View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewStyle("list")}
            aria-pressed={viewStyle === "list"}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-mono uppercase tracking-wider transition-colors ${
              viewStyle === "list"
                ? "bg-[#FBBF24] text-[#0A0A0A] font-bold"
                : "text-[#A3A3A3] hover:text-white"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List View</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 gap-3 text-neutral-400">
          <Loader2 className="w-6 h-6 animate-spin text-[#FBBF24]" />
          <span className="text-xs font-mono uppercase tracking-wider">
            Searching District Catalog...
          </span>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20 bg-[#0E0E0E] border border-[#222222] rounded-[8px] p-8 space-y-3 max-w-xl mx-auto">
          <h3 className="text-lg font-black uppercase text-white">NO PIECES MATCHED YOUR QUERY</h3>
          <p className="text-xs text-neutral-400">
            Try searching for keywords like &quot;Oversized&quot;, &quot;Heavyweight&quot;,
            &quot;Graphic&quot;, &quot;Black&quot;, or &quot;Drop&quot;.
          </p>
        </div>
      ) : viewStyle === "showcase" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-5">
          {products.map((product) => (
            <SearchProductCard key={product.id} product={product} viewStyle="showcase" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {products.map((product) => (
            <SearchProductCard key={product.id} product={product} viewStyle="list" />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={<div className="p-12 text-center text-white font-mono">LOADING SEARCH...</div>}
    >
      <SearchPageContent />
    </Suspense>
  );
}
