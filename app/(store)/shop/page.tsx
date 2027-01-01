import React from "react";
import type { Metadata } from "next";
import { getCachedShopProducts } from "@/lib/cache/catalog-cache";
import {
  ShopCatalogClient,
  type ShopFiltersState,
} from "@/components/product/ShopCatalogClient";

export const metadata: Metadata = {
  title: "Shop All Streetwear",
  description:
    "Explore oversized graphic tees, heavyweight cotton blanks, and limited drops from District19.",
};

interface ShopPageProps {
  searchParams?: Record<string, string | string[] | undefined>;
}

function readParam(val: string | string[] | undefined, fallback = "all"): string {
  if (Array.isArray(val)) return val[0] || fallback;
  return val || fallback;
}

export default async function ShopPage({ searchParams = {} }: ShopPageProps) {
  const rawPage = Number(readParam(searchParams.page, "1"));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const filters: ShopFiltersState = {
    category: readParam(searchParams.category, "all"),
    tag: readParam(searchParams.tag, "all"),
    size: readParam(searchParams.size, "all"),
    color: readParam(searchParams.color, "all"),
    price: readParam(searchParams.price, "all"),
    sort: readParam(searchParams.sort, "featured"),
    q: readParam(searchParams.q, ""),
    page,
  };

  let products: any[] = [];
  let totalCount = 0;
  let totalPages = 1;
  const limit = 24;

  try {
    const { value } = await getCachedShopProducts({ ...filters, limit });
    products = value.products;
    totalCount = value.totalCount;
    totalPages = value.totalPages;
  } catch (err) {
    console.error("Failed loading SSR catalog:", err);
  }

  return (
    <ShopCatalogClient
      products={products}
      filters={filters}
      pagination={{ page, totalPages, totalCount, limit }}
    />
  );
}
