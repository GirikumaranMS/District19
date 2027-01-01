import * as React from "react";
import prisma from "@/lib/db/prisma";

const cache =
  typeof React.cache === "function"
    ? React.cache
    : <T extends (...args: any[]) => any>(fn: T): T => fn;
import { withPriorPrice, withPriorPrices } from "@/lib/pricing-history";
import { SHOP_PRICE_RANGES } from "@/config/shop";
import {
  CACHE_KEYS,
  CACHE_TTLS,
  cacheGetOrSet,
  hashFilterKey,
} from "@/lib/cache/redis";

export interface CatalogFiltersInput {
  category?: string;
  tag?: string;
  size?: string;
  color?: string;
  price?: string;
  sort?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export async function getCachedHomePageData() {
  const isProd = process.env.NODE_ENV === "production";
  const key = CACHE_KEYS.homeLatest(isProd);

  return cacheGetOrSet(key, CACHE_TTLS.HOME_LATEST, async () => {
    const [rawProducts, reviews, heroBlock] = await Promise.all([
      prisma.product.findMany({
        where: {
          isPublished: true,
          ...(isProd ? { NOT: { tags: { contains: "demo" } } } : {}),
        },
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              size: true,
              price: true,
              stock: true,
            },
          },
          reviews: {
            where: { isApproved: true },
            select: { rating: true },
          },
          priceHistory: {
            orderBy: { effectiveFrom: "asc" },
            select: { price: true, effectiveFrom: true },
          },
        },
      }),
      prisma.review.findMany({
        where: { isApproved: true },
        take: 6,
        orderBy: { createdAt: "desc" },
        include: { product: { select: { name: true } } },
      }),
      prisma.contentBlock.findUnique({
        where: { blockKey: "hero_slides" },
      }),
    ]);

    let customSlides: any[] | undefined = undefined;
    if (heroBlock?.content) {
      try {
        const parsed = JSON.parse(heroBlock.content);
        if (Array.isArray(parsed) && parsed.length > 0) {
          customSlides = parsed;
        }
      } catch {
        customSlides = undefined;
      }
    }

    return {
      products: withPriorPrices(rawProducts),
      reviews,
      customSlides,
    };
  });
}

export async function getCachedShopProducts(input: CatalogFiltersInput) {
  const isProd = process.env.NODE_ENV === "production";
  const category = input.category || "all";
  const tag = input.tag || "all";
  const size = input.size || "all";
  const color = input.color || "all";
  const price = input.price || "all";
  const sort = input.sort || "featured";
  const q = (input.q || "").trim();
  const limit = Math.min(160, Math.max(1, input.limit ?? 24));
  const page = Math.max(1, input.page ?? 1);
  const skip = (page - 1) * limit;

  const sig = hashFilterKey({ isProd, category, tag, size, color, price, sort, q, limit });
  const key = CACHE_KEYS.productList(sig, page);

  return cacheGetOrSet(key, CACHE_TTLS.PRODUCT_LIST, async () => {
    const andConditions: Array<Record<string, unknown>> = [
      { isPublished: true },
      ...(isProd ? [{ NOT: { tags: { contains: "demo" } } }] : []),
    ];

    if (category !== "all") {
      andConditions.push({ category: { slug: category } });
    }
    if (tag === "best-sellers") {
      andConditions.push({ isBestSeller: true });
    } else if (tag === "limited-drops") {
      andConditions.push({ isLimitedDrop: true });
    }
    if (size !== "all" || color !== "all") {
      andConditions.push({
        variants: {
          some: {
            isActive: true,
            stock: { gt: 0 },
            ...(size !== "all" ? { size } : {}),
            ...(color !== "all"
              ? { colorName: { contains: color, mode: "insensitive" } }
              : {}),
          },
        },
      });
    }

    const priceObj = SHOP_PRICE_RANGES.find((p) => p.value === price);
    if (priceObj && priceObj.value !== "all") {
      andConditions.push({
        price: {
          ...(priceObj.min !== undefined ? { gte: priceObj.min } : {}),
          ...(priceObj.max !== undefined ? { lte: priceObj.max } : {}),
        },
      });
    }

    if (q) {
      andConditions.push({
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { tags: { contains: q, mode: "insensitive" } },
          { sku: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    const orderBy =
      sort === "newest"
        ? [{ createdAt: "desc" as const }]
        : sort === "bestseller"
          ? [{ isBestSeller: "desc" as const }, { createdAt: "desc" as const }]
          : sort === "price_asc"
            ? [{ price: "asc" as const }]
            : sort === "price_desc"
              ? [{ price: "desc" as const }]
              : [{ isFeatured: "desc" as const }, { createdAt: "desc" as const }];

    const where = { AND: andConditions };
    const [raw, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        take: limit,
        skip,
        orderBy,
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 2 },
          variants: {
            where: { isActive: true },
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              size: true,
              price: true,
              stock: true,
              imageUrl: true,
            },
          },
          reviews: {
            where: { isApproved: true },
            select: { rating: true },
          },
          priceHistory: {
            orderBy: { effectiveFrom: "asc" },
            select: { price: true, effectiveFrom: true },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products: withPriorPrices(raw),
      totalCount,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    };
  });
}

export const getCachedProductBySlug = cache(async (slug: string) => {
  return cacheGetOrSet(CACHE_KEYS.productDetail(slug), CACHE_TTLS.PRODUCT_DETAIL, async () => {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          orderBy: [{ colorName: "asc" }, { size: "asc" }],
        },
        reviews: {
          where: { isApproved: true },
          include: { images: true },
          orderBy: { createdAt: "desc" },
        },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    if (!product || !product.isPublished) return null;
    return withPriorPrice(product);
  }, { shouldCache: (val) => val !== null });
});

export async function getCachedRelatedProducts(product: {
  id: string;
  categoryId?: string | null;
  collectionId?: string | null;
}) {
  return cacheGetOrSet(
    CACHE_KEYS.productRelated(product.id),
    CACHE_TTLS.PRODUCT_DETAIL,
    async () => {
      const related = await prisma.product.findMany({
        where: {
          id: { not: product.id },
          isPublished: true,
          OR: [
            ...(product.categoryId ? [{ categoryId: product.categoryId }] : []),
            ...(product.collectionId ? [{ collectionId: product.collectionId }] : []),
          ],
        },
        take: 4,
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 2 },
          variants: {
            where: { isActive: true },
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              size: true,
              price: true,
              stock: true,
            },
          },
          reviews: { where: { isApproved: true }, select: { rating: true } },
          priceHistory: {
            orderBy: { effectiveFrom: "asc" },
            select: { price: true, effectiveFrom: true },
          },
        },
      });
      return withPriorPrices(related);
    }
  );
}

export async function getCachedCategoriesList() {
  return cacheGetOrSet(CACHE_KEYS.categoriesList(), CACHE_TTLS.CATEGORIES, async () => {
    return prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: { isPublished: true } } } },
      },
    });
  });
}

export async function getCachedCollectionsList() {
  return cacheGetOrSet(CACHE_KEYS.collectionsList(), CACHE_TTLS.COLLECTIONS, async () => {
    return prisma.collection.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: { isPublished: true } } } },
      },
    });
  });
}

export async function getCachedCategoryPage(slug: string) {
  return cacheGetOrSet(CACHE_KEYS.categoryPage(slug), CACHE_TTLS.CATEGORIES, async () => {
    const category = await prisma.category.findUnique({ where: { slug } });
    if (!category) return { category: null, products: [] };
    const products = await prisma.product.findMany({
      where: { categoryId: category.id, isPublished: true },
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 2 },
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            colorName: true,
            colorHex: true,
            size: true,
            price: true,
            stock: true,
          },
        },
        reviews: { where: { isApproved: true }, select: { rating: true } },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    return { category, products: withPriorPrices(products) };
  }, { shouldCache: (val) => val.category !== null });
}

export async function getCachedCollectionPage(slug: string) {
  return cacheGetOrSet(CACHE_KEYS.collectionPage(slug), CACHE_TTLS.COLLECTIONS, async () => {
    const collection = await prisma.collection.findUnique({ where: { slug } });
    if (!collection) return { collection: null, products: [] };
    const products = await prisma.product.findMany({
      where: { collectionId: collection.id, isPublished: true },
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 2 },
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            colorName: true,
            colorHex: true,
            size: true,
            price: true,
            stock: true,
          },
        },
        reviews: { where: { isApproved: true }, select: { rating: true } },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    return { collection, products: withPriorPrices(products) };
  }, { shouldCache: (val) => val.collection !== null });
}

export async function getCachedSearchIndex() {
  const isProd = process.env.NODE_ENV === "production";
  return cacheGetOrSet(
    CACHE_KEYS.searchIndex(isProd),
    CACHE_TTLS.SEARCH_INDEX,
    async () => {
      const products = await prisma.product.findMany({
        where: {
          isPublished: true,
          ...(isProd ? { NOT: { tags: { contains: "demo" } } } : {}),
        },
        orderBy: [{ isBestSeller: "desc" }, { isFeatured: "desc" }, { createdAt: "desc" }],
        take: 250,
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          price: true,
          compareAtPrice: true,
          productType: true,
          material: true,
          fit: true,
          tags: true,
          isNew: true,
          isBestSeller: true,
          isLimitedDrop: true,
          createdAt: true,
          category: { select: { name: true, slug: true } },
          collection: { select: { name: true, slug: true } },
          images: {
            orderBy: { sortOrder: "asc" },
            take: 2,
            select: { url: true, alt: true, viewType: true },
          },
          variants: {
            where: { isActive: true },
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              size: true,
              price: true,
              stock: true,
            },
          },
          priceHistory: {
            orderBy: { effectiveFrom: "asc" },
            select: { price: true, effectiveFrom: true },
          },
        },
      });
      const items = withPriorPrices(products);
      return { items, popular: items.slice(0, 4) };
    }
  );
}
