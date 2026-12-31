import { z } from "zod";

export const PRODUCT_SIZE_VALUES = [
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

export const r2PresignSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  folder: z
    .enum(["products", "custom-artwork", "banners", "hero", "collections"])
    .default("custom-artwork"),
  fileSizeBytes: z.number().int().positive().max(15 * 1024 * 1024),
});

export const variantUpsertSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  colorName: z.string().trim().min(1).max(60),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  size: z.enum(PRODUCT_SIZE_VALUES),
  gsm: z.number().int().min(140).max(500).default(240),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative(),
  imageUrl: z.string().url().nullable().optional(),
});

export const checkoutRequestSchema = z.object({
  couponCode: z.string().trim().max(40).optional().nullable(),
  paymentMethod: z.enum(["UPI", "CARD", "NETBANKING"]).default("UPI"),
  shippingAddress: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    phone: z.string().trim().min(7).max(20),
    addressLine1: z.string().trim().min(3).max(200),
    addressLine2: z.string().trim().max(200).optional().nullable(),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(4).max(20),
    country: z.string().trim().min(2).max(80).default("India"),
  }),
  notes: z.string().trim().max(500).optional().nullable(),
});
