/**
 * Custom Studio pricing — single source of truth shared by the customizer
 * options API, the order API (server-side price verification) and the studio UI.
 */
import { GARMENTS_REGISTRY, CUSTOM_COLOR_CONFIG, getWeightTierLabel, type WeightTierLabel } from "@/config/garments";
import { isPlacementKey, type PlacementKey } from "./config";

export const DEFAULT_CUSTOM_BASE_PRICE = GARMENTS_REGISTRY["oversized-tee"].basePrice;

export const GARMENT_BASE_PRICES: Record<string, number> = {
  "oversized-tee": GARMENTS_REGISTRY["oversized-tee"].basePrice,
  "regular-tee": GARMENTS_REGISTRY["regular-tee"].basePrice,
  "oversized-hoodie": GARMENTS_REGISTRY["oversized-hoodie"].basePrice,
  "oversized-sweatshirt": GARMENTS_REGISTRY["oversized-sweatshirt"].basePrice,
};

export interface PrintPricingEntry {
  placementKey: string;
  placementName: string;
  price: number;
  isIncluded: boolean;
  isActive?: boolean;
  printTechnique?: string | null;
}

export const DEFAULT_PRINT_PRICING: PrintPricingEntry[] = [
  { placementKey: "front_custom", placementName: "Front Custom Print", price: 0, isIncluded: true, isActive: true, printTechnique: null },
  { placementKey: "chest", placementName: "Chest Print (25 × 10 cm)", price: 0, isIncluded: true, isActive: true, printTechnique: null },
  { placementKey: "brand_logo", placementName: "Brand Logo (9 × 9 cm)", price: 0, isIncluded: true, isActive: true, printTechnique: null },
  { placementKey: "back", placementName: "Back Print (Any Size)", price: 0, isIncluded: true, isActive: true, printTechnique: null },
  { placementKey: "left_sleeve", placementName: "Left sleeve print", price: 0, isIncluded: true, isActive: true, printTechnique: null },
  { placementKey: "right_sleeve", placementName: "Right sleeve print", price: 0, isIncluded: true, isActive: true, printTechnique: null },
];

export function getGarmentBasePrice(slug: string, fallback = DEFAULT_CUSTOM_BASE_PRICE): number {
  return GARMENT_BASE_PRICES[slug] ?? fallback;
}

/**
 * Price of one placement. Uses the configured (DB) matrix first and falls back
 * to the default matrix for keys the DB does not define.
 */
export function getPlacementPrice(key: PlacementKey, pricing: PrintPricingEntry[]): number {
  const entry =
    pricing.find((p) => p.placementKey === key) ?? DEFAULT_PRINT_PRICING.find((p) => p.placementKey === key);
  if (!entry || entry.isIncluded) return 0;
  return Math.max(0, Number(entry.price) || 0);
}

export function isPlacementEnabled(key: PlacementKey, pricing: PrintPricingEntry[]): boolean {
  const entry = pricing.find((p) => p.placementKey === key);
  if (!entry) return true;
  return entry.isActive !== false;
}

/** De-duplicates and maps legacy ids ("outer-sleeve" -> "left_sleeve"), dropping unknown keys. */
export function normalizePlacementKeys(input: unknown): PlacementKey[] {
  const list = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(",").map((s) => s.trim())
      : [];
  const out: PlacementKey[] = [];
  for (const raw of list) {
    const k = raw === "outer-sleeve" || raw === "outer_sleeve" ? "left_sleeve" : raw;
    if (isPlacementKey(k) && !out.includes(k)) out.push(k);
  }
  return out;
}

export interface SnapshotPlacementLine {
  id: PlacementKey;
  key: PlacementKey;
  label: string;
  amount: number;
  price: number;
  artworkUrl?: string | null;
}

export interface CustomPriceBreakdown {
  basePrice: number;
  /** Signed fabric weight delta in INR (can be negative, zero, or positive). */
  weightDiff: number;
  customColorSurcharge: number;
  addOns: Array<{ key: PlacementKey; price: number }>;
  placementItems: SnapshotPlacementLine[];
  unitPrice: number;
}

export interface CustomUnitPriceOptions {
  weightDiff?: number;
  customColorSurcharge?: number;
  sleeveBundlePrice?: number | null;
}

export function computeCustomUnitPrice(
  basePrice: number,
  placements: PlacementKey[],
  pricing: PrintPricingEntry[],
  extra?: CustomUnitPriceOptions
): CustomPriceBreakdown {
  const rawDelta = Number(extra?.weightDiff);
  const weightDiff = Number.isFinite(rawDelta) ? Math.round(rawDelta) : 0;
  const customColorSurcharge = Math.max(0, Number(extra?.customColorSurcharge) || 0);

  const hasLeft = placements.includes("left_sleeve");
  const hasRight = placements.includes("right_sleeve");
  const applyBundle =
    hasLeft &&
    hasRight &&
    typeof extra?.sleeveBundlePrice === "number" &&
    Number.isFinite(extra.sleeveBundlePrice) &&
    extra.sleeveBundlePrice >= 0;

  const placementItems: SnapshotPlacementLine[] = placements.map((key) => {
    const entry =
      pricing.find((p) => p.placementKey === key) ??
      DEFAULT_PRINT_PRICING.find((p) => p.placementKey === key);
    let price = getPlacementPrice(key, pricing);
    if (applyBundle) {
      if (key === "left_sleeve") price = Math.round(extra!.sleeveBundlePrice!);
      if (key === "right_sleeve") price = 0;
    }
    return {
      id: key,
      key,
      label: entry?.placementName || key,
      amount: price,
      price,
    };
  });

  const addOns = placementItems
    .filter((a) => a.price > 0)
    .map(({ key, price }) => ({ key, price }));

  const placementsSum = placementItems.reduce((sum, a) => sum + a.price, 0);
  const unitPrice = Math.max(0, basePrice + weightDiff + customColorSurcharge + placementsSum);

  return {
    basePrice,
    weightDiff,
    customColorSurcharge,
    addOns,
    placementItems,
    unitPrice,
  };
}

export interface CustomPriceSnapshot {
  version: 1;
  garmentSlug: string;
  garmentName: string;
  colorName: string;
  colorHex: string;
  isCustomColor: boolean;
  customColorSurcharge: number;
  gsm: number;
  weightLabel: WeightTierLabel;
  /** Signed INR difference vs default weight (kept alongside weightSurcharge for backward compatibility). */
  weightDelta: number;
  weightSurcharge: number;
  basePrice: number;
  placements: SnapshotPlacementLine[];
  unitPrice: number;
  quantity: number;
  total: number;
}

export function buildCustomPriceSnapshot(params: {
  garmentSlug: string;
  garmentName: string;
  colorName: string;
  colorHex: string;
  isCustomColor: boolean;
  customColorSurcharge?: number;
  gsm: number;
  weightSurcharge?: number;
  basePrice: number;
  placements: SnapshotPlacementLine[];
  unitPrice: number;
  quantity: number;
}): CustomPriceSnapshot {
  const customColorSurcharge = Math.max(
    0,
    Number(params.customColorSurcharge ?? (params.isCustomColor ? CUSTOM_COLOR_CONFIG.surcharge : 0)) || 0
  );
  const rawDelta = Number(params.weightSurcharge);
  const weightDelta = Number.isFinite(rawDelta) ? Math.round(rawDelta) : 0;
  const qty = Math.max(1, Math.round(params.quantity || 1));

  return {
    version: 1,
    garmentSlug: params.garmentSlug,
    garmentName: params.garmentName,
    colorName: params.colorName,
    colorHex: params.colorHex.toUpperCase(),
    isCustomColor: params.isCustomColor,
    customColorSurcharge,
    gsm: params.gsm,
    weightLabel: getWeightTierLabel(params.gsm, params.garmentSlug),
    weightDelta,
    weightSurcharge: weightDelta,
    basePrice: params.basePrice,
    placements: params.placements,
    unitPrice: params.unitPrice,
    quantity: qty,
    total: params.unitPrice * qty,
  };
}
