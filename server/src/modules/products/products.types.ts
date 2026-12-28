export type ProductType = "READY_MADE" | "CUSTOMIZABLE";
export type ProductSize = "XXS" | "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL" | "4XL" | "5XL";

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductImageRecord {
  id: string;
  productId: string;
  url: string;
  altText: string;
  viewType: "front" | "back" | "left_sleeve" | "right_sleeve" | "detail";
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariantRecord {
  id: string;
  productId: string;
  sku: string;
  colorName: string;
  colorHex: string;
  size: ProductSize;
  gsm: number;
  priceOverrideInr: number | null;
  stockAvailable: number;
  isActive: boolean;
}

export interface ProductRecord {
  id: string;
  categoryId: string | null;
  category?: { id: string; name: string; slug: string } | null;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription: string;
  productType: ProductType;
  material: string;
  fit: string;
  gsm: number;
  basePriceInr: number;
  compareAtPriceInr: number | null;
  printableRegions: Array<{
    id: string;
    label: string;
    widthCm: number;
    heightCm: number;
    enabled: boolean;
  }>;
  customizationOptions: Record<string, unknown>;
  collectionSlugs: string[];
  tags: string[];
  isPublished: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  images: ProductImageRecord[];
  variants: ProductVariantRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductListQuery {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  collection?: string;
  productType?: ProductType;
  size?: ProductSize;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  isNew?: boolean;
  bestSeller?: boolean;
  sort: "featured" | "newest" | "price_asc" | "price_desc" | "bestseller";
  includeUnpublished: boolean;
}
