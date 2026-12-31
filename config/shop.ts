export interface ShopPriceRange {
  label: string;
  value: string;
  min?: number;
  max?: number;
}

export const SHOP_PRICE_RANGES: ShopPriceRange[] = [
  { label: "All Prices", value: "all" },
  { label: "Under ₹1,000", value: "under-1000", min: 0, max: 1000 },
  { label: "₹1,000 – ₹1,500", value: "1000-1500", min: 1000, max: 1500 },
  { label: "Above ₹1,500", value: "above-1500", min: 1500, max: 99999 },
];
