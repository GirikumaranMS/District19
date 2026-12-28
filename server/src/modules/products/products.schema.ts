import { z } from "zod";

export const PRODUCT_SIZES = [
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
] as const;

const optionalBool = z.preprocess((val) => {
  if (val === "true" || val === true) return true;
  if (val === "false" || val === false) return false;
  return undefined;
}, z.boolean().optional());

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  collection: z.string().trim().max(80).optional(),
  productType: z.enum(["READY_MADE", "CUSTOMIZABLE"]).optional(),
  size: z.enum(PRODUCT_SIZES).optional(),
  color: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().finite().min(0).optional(),
  maxPrice: z.coerce.number().finite().min(0).optional(),
  featured: optionalBool,
  isNew: optionalBool,
  bestSeller: optionalBool,
  includeUnpublished: optionalBool.default(false),
  sort: z
    .enum(["featured", "newest", "price_asc", "price_desc", "bestseller"])
    .default("featured"),
});

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens"),
    description: z.string().trim().max(500).nullable().optional(),
    imageUrl: z.string().trim().nullable().optional(),
    displayOrder: z.coerce.number().int().min(0).default(0),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const createProductSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    name: z.string().trim().min(2).max(160),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[a-z0-9-]+$/),
    sku: z.string().trim().min(2).max(80),
    description: z.string().trim().max(5000).default(""),
    shortDescription: z.string().trim().max(400).default(""),
    productType: z.enum(["READY_MADE", "CUSTOMIZABLE"]).default("READY_MADE"),
    material: z.string().trim().max(200).default("100% Combed Cotton"),
    fit: z.string().trim().max(200).default("Oversized Boxy Drop-Shoulder"),
    gsm: z.coerce.number().int().min(100).max(800).default(240),
    basePriceInr: z.coerce.number().positive(),
    compareAtPriceInr: z.coerce.number().positive().nullable().optional(),
    printableRegions: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          widthCm: z.number().positive(),
          heightCm: z.number().positive(),
          enabled: z.boolean(),
        })
      )
      .optional()
      .default([]),
    customizationOptions: z.record(z.unknown()).optional().default({}),
    collectionSlugs: z.array(z.string().trim().min(1)).optional().default([]),
    tags: z.array(z.string().trim().min(1)).optional().default([]),
    isPublished: z.boolean().optional().default(false),
    isFeatured: z.boolean().optional().default(false),
    isNew: z.boolean().optional().default(true),
    isBestSeller: z.boolean().optional().default(false),
    images: z
      .array(
        z.object({
          url: z.string().min(1),
          altText: z.string().optional().default(""),
          viewType: z
            .enum(["front", "back", "left_sleeve", "right_sleeve", "detail"])
            .default("front"),
          isPrimary: z.boolean().optional().default(false),
          sortOrder: z.number().int().min(0).optional().default(0),
        })
      )
      .optional()
      .default([]),
  })
  .strict();

export const updateProductSchema = createProductSchema.partial().strict();

export const publishToggleSchema = z
  .object({
    isPublished: z.boolean(),
  })
  .strict();

export const createVariantSchema = z
  .object({
    sku: z.string().trim().min(2).max(80),
    colorName: z.string().trim().min(1).max(60),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid 6-digit hex color"),
    size: z.enum(PRODUCT_SIZES),
    gsm: z.coerce.number().int().min(100).max(800).default(240),
    priceOverrideInr: z.coerce.number().positive().nullable().optional(),
    initialStock: z.coerce.number().int().min(0).default(25),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateVariantSchema = createVariantSchema.omit({ initialStock: true }).partial().strict();
