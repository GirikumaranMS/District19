export const PRODUCT_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"] as const;

export type ProductSize = (typeof PRODUCT_SIZES)[number];

// These are the sizes already present in the original product and blank seed.
// New sizes are supported by the app but are never added to existing products automatically.
export const EXISTING_CATALOG_SEED_SIZES = ["S", "M", "L", "XL", "XXL"] as const satisfies readonly ProductSize[];

export const SHOP_SIZE_FILTER_OPTIONS = ["all", ...PRODUCT_SIZES] as const;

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
  size: ProductSize;
  chestIn: number | null;
  frontLengthIn: number | null;
  acrossShoulderIn: number | null;
}

export const SIZE_GUIDE_MEASUREMENTS: readonly SizeGuideMeasurement[] = [
  { size: "XXS", chestIn: null, frontLengthIn: null, acrossShoulderIn: null },
  { size: "XS", chestIn: 38, frontLengthIn: 26, acrossShoulderIn: 17 },
  { size: "S", chestIn: 42, frontLengthIn: 29, acrossShoulderIn: 20.5 },
  { size: "M", chestIn: 44, frontLengthIn: 29.8, acrossShoulderIn: 21.3 },
  { size: "L", chestIn: 46, frontLengthIn: 30.5, acrossShoulderIn: 22 },
  { size: "XL", chestIn: 48, frontLengthIn: 31.3, acrossShoulderIn: 22.8 },
  { size: "XXL", chestIn: 50, frontLengthIn: 32, acrossShoulderIn: 23.5 },
  { size: "3XL", chestIn: null, frontLengthIn: null, acrossShoulderIn: null },
  { size: "4XL", chestIn: null, frontLengthIn: null, acrossShoulderIn: null },
  { size: "5XL", chestIn: null, frontLengthIn: null, acrossShoulderIn: null },
];

export function formatSizeMeasurement(inches: number | null, unit: "inches" | "cm"): string {
  if (inches === null) return "Awaiting measurements";
  if (unit === "inches") return `${inches}\"`;
  return `${(inches * 2.54).toFixed(1)} cm`;
}
