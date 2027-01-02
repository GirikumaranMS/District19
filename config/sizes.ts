export const PRODUCT_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"] as const;

export type ProductSize = (typeof PRODUCT_SIZES)[number];

/** Standard storefront-displayed size range (omitting XXS, 4XL, 5XL). */
export const DISPLAY_PRODUCT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as const satisfies readonly ProductSize[];

export const EXCLUDED_DISPLAY_SIZE_SET = new Set<string>(["XXS", "4XL", "5XL"]);

export const EXISTING_CATALOG_SEED_SIZES = ["S", "M", "L", "XL", "XXL"] as const satisfies readonly ProductSize[];

export const SHOP_SIZE_FILTER_OPTIONS = ["all", ...DISPLAY_PRODUCT_SIZES] as const;

export function isProductSize(value: string): value is ProductSize {
  return PRODUCT_SIZES.includes(value as ProductSize);
}

export function compareProductSizes(a: string, b: string): number {
  const ai = PRODUCT_SIZES.indexOf(a.toUpperCase() as ProductSize);
  const bi = PRODUCT_SIZES.indexOf(b.toUpperCase() as ProductSize);
  if (ai === -1 && bi === -1) return a.localeCompare(b);
  if (ai === -1) return 1;
  if (bi === -1) return -1;
  return ai - bi;
}

export interface SizeGuideMeasurement {
  size: string;
  chestIn: number | null;
  frontLengthIn: number | null;
  acrossShoulderIn: number | null;
}

export interface SizeChartConfig {
  title: string;
  subtitle: string;
  showFitComparison: boolean;
  regularFitLabel: string;
  oversizedFitLabel: string;
  fitTip: string;
  rows: SizeGuideMeasurement[];
}

export const SIZE_GUIDE_MEASUREMENTS: readonly SizeGuideMeasurement[] = [
  { size: "XS", chestIn: 38, frontLengthIn: 26, acrossShoulderIn: 17 },
  { size: "S", chestIn: 42, frontLengthIn: 29, acrossShoulderIn: 20.5 },
  { size: "M", chestIn: 44, frontLengthIn: 29.8, acrossShoulderIn: 21.3 },
  { size: "L", chestIn: 46, frontLengthIn: 30.5, acrossShoulderIn: 22 },
  { size: "XL", chestIn: 48, frontLengthIn: 31.3, acrossShoulderIn: 22.8 },
  { size: "XXL", chestIn: 50, frontLengthIn: 32, acrossShoulderIn: 23.5 },
  { size: "3XL", chestIn: null, frontLengthIn: null, acrossShoulderIn: null },
];

export const DEFAULT_SIZE_CHART: SizeChartConfig = {
  title: "OVERSIZED T-SHIRT",
  subtitle: "Relaxed Oversized Streetwear Fit",
  showFitComparison: true,
  regularFitLabel: "REGULAR FIT",
  oversizedFitLabel: "OVERSIZED FIT",
  fitTip:
    "Our oversized tees feature an intentional dropped shoulder and wider sleeve cut. Order your usual size for streetwear drape, or size down for a regular fit.",
  rows: SIZE_GUIDE_MEASUREMENTS.map((r) => ({ ...r })),
};

export function formatSizeMeasurement(inches: number | null, unit: "inches" | "cm"): string {
  if (inches === null || Number.isNaN(inches)) return "—";
  if (unit === "inches") return `${inches}\"`;
  return `${Math.round(inches * 2.54)}`;
}
