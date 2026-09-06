"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Loader2 } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductGrid";

function SearchPageContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q") || "";

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function executeSearch() {
      setLoading(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(query)}&limit=30`);
        const data = await res.json();
        if (data.products) {
          setProducts(data.products);
        }
      } catch (err) {
        console.error("Search failed", err);
      } finally {
        setLoading(false);
      }
    }
    executeSearch();
  }, [query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-[#222222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Search Results
        </span>
        <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          {query ? `RESULTS FOR "${query}"` : "ALL PRODUCTS"}
        </h1>
        <p className="text-xs font-mono text-neutral-400 mt-1">
          Found {products.length} matching streetwear pieces
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 gap-3 text-neutral-400">
          <Loader2 className="w-6 h-6 animate-spin text-white" />
          <span className="text-xs font-mono uppercase tracking-wider">Searching District Catalog...</span>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20 bg-[#0E0E0E] border border-[#222222] p-8 space-y-3 max-w-xl mx-auto">
          <h3 className="text-lg font-black uppercase text-white">NO PIECES MATCHED YOUR QUERY</h3>
          <p className="text-xs text-neutral-400">Try searching for keywords like &quot;Oversized&quot;, &quot;Heavyweight&quot;, &quot;Graphic&quot;, &quot;Black&quot;, or &quot;Drop&quot;.</p>
        </div>
      ) : (
        <ProductGrid products={products} columns={4} />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-white font-mono">LOADING SEARCH...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}
