export interface PriceHistoryEntry {
  price: number;
  effectiveFrom: Date | string;
}

export interface DisplayPricingResult {
  price: number;
  priorPrice: number | null;
  discountPercent: number;
  hasDiscount: boolean;
}

export type ProductBadgeTone = "soldout" | "discount" | "outline";

export interface ProductBadgeInfo {
  label: string;
  tone: ProductBadgeTone;
  kind: "soldout" | "low-stock" | "discount" | "limited" | "new" | "bestseller";
}

export const LOW_STOCK_THRESHOLD = 5;
export const PRIOR_PRICE_WINDOW_DAYS = 30;
export const NEW_PRODUCT_WINDOW_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Computes the statutory 30-day "prior price" (the lowest price charged in the
 * 30 days immediately before the latest price cut).
 *
 * Returns null when:
 * - There is no price history (new product) or only one historical price equal to currentPrice.
 * - The current price is not strictly below the 30-day pre-cut lowest price.
 */
export function computePriorPrice(
  currentPrice: number,
  history: PriceHistoryEntry[] | null | undefined,
  now: Date = new Date()
): number | null {
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) return null;
  if (!Array.isArray(history) || history.length === 0) return null;

  const nowMs = now.getTime();
  const normalized = history
    .map((entry) => ({
      price: Number(entry.price),
      time: new Date(entry.effectiveFrom).getTime(),
    }))
    .filter((entry) => Number.isFinite(entry.price) && entry.price > 0 && Number.isFinite(entry.time) && entry.time <= nowMs)
    .sort((a, b) => a.time - b.time);

  if (normalized.length === 0) return null;

  // Locate when the active currentPrice run began.
  const lastEntry = normalized[normalized.length - 1];
  let cutIndex = normalized.length;
  let cutTime = nowMs;

  if (Math.abs(lastEntry.price - currentPrice) < 0.005) {
    cutIndex = normalized.length - 1;
    while (cutIndex > 0 && Math.abs(normalized[cutIndex - 1].price - currentPrice) < 0.005) {
      cutIndex--;
    }
    if (cutIndex === 0) {
      // Only one price has ever existed for this product.
      return null;
    }
    cutTime = normalized[cutIndex].time;
  }

  const preCutEntries = normalized.slice(0, cutIndex);
  if (preCutEntries.length === 0) return null;

  const windowStart = cutTime - PRIOR_PRICE_WINDOW_DAYS * DAY_MS;

  // Any price set inside [windowStart, cutTime) was charged in the 30-day pre-cut window.
  const windowPrices = preCutEntries.filter((e) => e.time >= windowStart && e.time < cutTime);

  // Also include the active carryover price immediately preceding windowStart,
  // since it remained in force at the start of the 30-day window.
  let carryover: { price: number; time: number } | undefined;
  for (let i = preCutEntries.length - 1; i >= 0; i--) {
    if (preCutEntries[i].time < windowStart) {
      carryover = preCutEntries[i];
      break;
    }
  }

  const candidates = carryover ? [carryover, ...windowPrices] : windowPrices;
  if (candidates.length === 0) return null;

  const lowestPrior = Math.min(...candidates.map((c) => c.price));
  if (lowestPrior > currentPrice + 0.005) {
    return lowestPrior;
  }

  return null;
}

/**
 * Resolves customer-facing price and genuine discount display.
 * A manual compareAtPrice is never used for strike-through unless verified by
 * the computed 30-day prior price (which is itself authoritative).
 */
export function getDisplayPricing({
  price,
  compareAtPrice,
  priorPrice: precomputedPriorPrice,
  priceHistory,
  now = new Date(),
}: {
  price: number;
  compareAtPrice?: number | null;
  priorPrice?: number | null;
  priceHistory?: PriceHistoryEntry[] | null;
  now?: Date;
}): DisplayPricingResult {
  const computedPrior =
    precomputedPriorPrice !== undefined
      ? precomputedPriorPrice
      : computePriorPrice(price, priceHistory, now);

  if (!computedPrior || computedPrior <= price) {
    return {
      price,
      priorPrice: null,
      discountPercent: 0,
      hasDiscount: false,
    };
  }

  // Only honor compareAtPrice if it equals the computed prior price; otherwise use computedPrior.
  const effectivePrior =
    compareAtPrice && Math.abs(compareAtPrice - computedPrior) < 0.5
      ? compareAtPrice
      : computedPrior;

  const discountPercent = Math.round(((effectivePrior - price) / effectivePrior) * 100);
  if (discountPercent < 1) {
    return {
      price,
      priorPrice: null,
      discountPercent: 0,
      hasDiscount: false,
    };
  }

  return {
    price,
    priorPrice: effectivePrior,
    discountPercent,
    hasDiscount: true,
  };
}

/**
 * Returns ALL genuine active labels for a product strictly from real database flags
 * and verified 30-day prior-price discounts. Never fabricates ratings, offers, or labels.
 */
export function getProductCardTags({
  totalStock,
  lowStockThreshold = LOW_STOCK_THRESHOLD,
  hasDiscount,
  discountPercent,
  isLimitedDrop,
  isNew,
  createdAt,
  isBestSeller,
  now = new Date(),
}: {
  totalStock: number;
  lowStockThreshold?: number;
  hasDiscount: boolean;
  discountPercent: number;
  isLimitedDrop?: boolean;
  isNew?: boolean;
  createdAt?: Date | string | null;
  isBestSeller?: boolean;
  now?: Date;
}): ProductBadgeInfo[] {
  if (totalStock <= 0) {
    return [{ label: "Sold out", tone: "soldout", kind: "soldout" }];
  }

  const tags: ProductBadgeInfo[] = [];

  if (hasDiscount && discountPercent >= 1) {
    tags.push({ label: `${discountPercent}% OFF`, tone: "discount", kind: "discount" });
  }
  if (totalStock <= lowStockThreshold) {
    tags.push({ label: `Only ${totalStock} left`, tone: "outline", kind: "low-stock" });
  }
  if (isLimitedDrop) {
    tags.push({ label: "Limited", tone: "outline", kind: "limited" });
  }

  const publishedAtMs = createdAt ? new Date(createdAt).getTime() : NaN;
  const isPublishedWithin14Days =
    Number.isFinite(publishedAtMs) &&
    now.getTime() - publishedAtMs <= NEW_PRODUCT_WINDOW_DAYS * DAY_MS;

  if (Boolean(isNew) || isPublishedWithin14Days) {
    tags.push({ label: "New", tone: "outline", kind: "new" });
  }

  if (isBestSeller) {
    tags.push({ label: "Bestseller", tone: "outline", kind: "bestseller" });
  }

  return tags;
}

/**
 * Selects AT MOST ONE badge in strict business priority:
 * Sold out > Low stock > Discount > Limited > New (<= 14d) > Bestseller.
 */
export function getProductBadge({
  totalStock,
  lowStockThreshold = LOW_STOCK_THRESHOLD,
  hasDiscount,
  discountPercent,
  isLimitedDrop,
  isNew,
  createdAt,
  isBestSeller,
  now = new Date(),
}: {
  totalStock: number;
  lowStockThreshold?: number;
  hasDiscount: boolean;
  discountPercent: number;
  isLimitedDrop?: boolean;
  isNew?: boolean;
  createdAt?: Date | string | null;
  isBestSeller?: boolean;
  now?: Date;
}): ProductBadgeInfo | null {
  if (totalStock <= 0) {
    return { label: "Sold out", tone: "soldout", kind: "soldout" };
  }
  if (totalStock <= lowStockThreshold) {
    return { label: `Only ${totalStock} left`, tone: "outline", kind: "low-stock" };
  }
  if (hasDiscount && discountPercent >= 1) {
    return { label: `-${discountPercent}%`, tone: "discount", kind: "discount" };
  }
  if (isLimitedDrop) {
    return { label: "Limited", tone: "outline", kind: "limited" };
  }

  const publishedAtMs = createdAt ? new Date(createdAt).getTime() : NaN;
  const isPublishedWithin14Days =
    Number.isFinite(publishedAtMs) &&
    now.getTime() - publishedAtMs <= NEW_PRODUCT_WINDOW_DAYS * DAY_MS;

  if (isPublishedWithin14Days || (!createdAt && isNew)) {
    return { label: "New", tone: "outline", kind: "new" };
  }

  if (isBestSeller) {
    return { label: "Bestseller", tone: "outline", kind: "bestseller" };
  }

  return null;
}

/**
 * Formats card title in clean title case without ALL-CAPS shouting or decorative emoji noise.
 */
export function formatProductCardTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0F]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return rawTitle.trim();

  // If the incoming string was authored all-uppercase (ignoring [DEMO]), normalize to title case.
  const lettersOnly = cleaned.replace(/\[DEMO\]/gi, "").replace(/[^a-zA-Z]/g, "");
  const isAllUpper = lettersOnly.length > 0 && lettersOnly === lettersOnly.toUpperCase();
  if (!isAllUpper) return cleaned;

  return cleaned
    .split(" ")
    .map((word) => {
      if (word.toUpperCase() === "[DEMO]") return "[DEMO]";
      if (/^D19$/i.test(word)) return "D19";
      if (/^[0-9]+$/.test(word)) return word;
      if (word.length === 1) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

/**
 * Attaches computed 30-day priorPrice to a serialized product object.
 */
export function withPriorPrice<
  T extends { price: number; priceHistory?: PriceHistoryEntry[] | null }
>(product: T, now: Date = new Date()): T & { priorPrice: number | null } {
  const priorPrice = computePriorPrice(product.price, product.priceHistory, now);
  return {
    ...product,
    priorPrice,
  };
}

export function withPriorPrices<
  T extends { price: number; priceHistory?: PriceHistoryEntry[] | null }
>(products: T[], now: Date = new Date()): Array<T & { priorPrice: number | null }> {
  return products.map((product) => withPriorPrice(product, now));
}
