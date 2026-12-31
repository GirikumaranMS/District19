"use client";

export interface IndexedProduct {
  id: string;
  name: string;
  slug: string;
  sku?: string | null;
  price: number;
  compareAtPrice?: number | null;
  priorPrice?: number | null;
  productType?: string | null;
  material?: string | null;
  fit?: string | null;
  tags?: string | null;
  isNew?: boolean;
  isBestSeller?: boolean;
  isLimitedDrop?: boolean;
  createdAt?: string | Date | null;
  category?: { name: string; slug: string } | null;
  collection?: { name: string; slug: string } | null;
  images: Array<{ url: string; alt?: string | null; viewType?: string }>;
  variants?: Array<{
    id: string;
    colorName: string;
    colorHex: string | null;
    size: string;
    stock: number;
    price?: number | null;
  }>;
  priceHistory?: Array<{ price: number; effectiveFrom: string | Date }>;
}

interface IndexCache {
  items: IndexedProduct[];
  popular: IndexedProduct[];
  fetchedAt: number;
}

const INDEX_TTL_MS = 60_000;
let cache: IndexCache | null = null;
let inflight: Promise<IndexCache | null> | null = null;

export function getCachedSearchIndex(): IndexCache | null {
  if (!cache) return null;
  if (Date.now() - cache.fetchedAt > INDEX_TTL_MS) {
    return cache; // Stale-while-revalidate: still usable immediately
  }
  return cache;
}

export async function loadSearchIndex(force = false): Promise<IndexCache | null> {
  if (!force && cache && Date.now() - cache.fetchedAt <= INDEX_TTL_MS) {
    return cache;
  }
  if (inflight) return inflight;

  inflight = fetch("/api/products/search-index")
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data?.items)) return null;
      const next: IndexCache = {
        items: data.items,
        popular: Array.isArray(data.popular) ? data.popular : data.items.slice(0, 4),
        fetchedAt: Date.now(),
      };
      cache = next;
      return next;
    })
    .catch(() => cache)
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function prefetchSearchIndex() {
  if (typeof window === "undefined") return;
  void loadSearchIndex(false);
}

/**
 * Scores and ranks catalog products client-side in < 2ms for zero-latency search typing.
 */
export function filterIndexedProducts(
  items: IndexedProduct[],
  rawQuery: string,
  limit = 48
): IndexedProduct[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: IndexedProduct; score: number }> = [];

  for (const item of items) {
    const name = item.name.toLowerCase();
    const sku = (item.sku || "").toLowerCase();
    const tags = (item.tags || "").toLowerCase();
    const category = (item.category?.name || "").toLowerCase();
    const collection = (item.collection?.name || "").toLowerCase();
    const fit = (item.fit || "").toLowerCase();
    const material = (item.material || "").toLowerCase();
    const colors = (item.variants || []).map((v) => v.colorName.toLowerCase()).join(" ");
    const haystack = `${name} ${sku} ${tags} ${category} ${collection} ${fit} ${material} ${colors} ${item.slug}`;

    let matchesAll = true;
    let score = 0;

    for (const token of tokens) {
      if (!haystack.includes(token)) {
        matchesAll = false;
        break;
      }
      if (name === q) score += 120;
      else if (name.startsWith(token)) score += 45;
      else if (name.includes(token)) score += 28;
      if (sku.includes(token)) score += 32;
      if (category.includes(token) || tags.includes(token)) score += 16;
      if (colors.includes(token) || fit.includes(token) || material.includes(token)) score += 10;
    }

    if (matchesAll) {
      if (item.isBestSeller) score += 4;
      if (item.isNew || item.isLimitedDrop) score += 2;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}
