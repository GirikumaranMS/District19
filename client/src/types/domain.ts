export type UserRole = "customer" | "admin" | "production_staff" | "order_staff";
export type ProductType = "READY_MADE" | "CUSTOMIZABLE";
export type ProductSize = "XXS" | "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL" | "4XL" | "5XL";

export const PRODUCT_SIZES: readonly ProductSize[] = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "4XL",
  "5XL",
];

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  avatarUrl: string | null;
  isActive: boolean;
}

export interface Address {
  id: string;
  label: string | null;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string;
  viewType: "front" | "back" | "left_sleeve" | "right_sleeve" | "detail";
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string;
  size: ProductSize;
  gsm: number;
  priceOverrideInr: number | null;
  stockAvailable: number;
  isActive: boolean;
}

export interface Product {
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
  collectionSlugs: string[];
  tags: string[];
  isPublished: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
}
