import { z } from "zod";

export const orderItemInputSchema = z.object({
  variantId: z.string().uuid("Valid product variant ID required"),
  quantity: z.number().int().min(1).max(20),
  itemType: z.enum(["READY_MADE", "CUSTOM"]).default("READY_MADE"),
  designId: z.string().uuid().optional().nullable(),
  designVersionId: z.string().uuid().optional().nullable(),
});

export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(4).max(20),
  country: z.string().trim().min(2).max(80).default("India"),
});

export const quoteOrderSchema = z.object({
  items: z.array(orderItemInputSchema).min(1).max(30),
  couponCode: z.string().trim().max(40).optional().nullable(),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemInputSchema).min(1, "Cart cannot be empty").max(30),
  couponCode: z.string().trim().max(40).optional().nullable(),
  addressId: z.string().uuid().optional(),
  shippingAddress: shippingAddressSchema.optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotalInr: z.number().nonnegative(),
});

export const createCouponSchema = z.object({
  code: z.string().trim().min(3).max(40).transform((s) => s.toUpperCase()),
  discountType: z.enum(["PERCENTAGE", "FIXED_INR"]),
  discountValue: z.number().positive(),
  minOrderInr: z.number().nonnegative().default(0),
  maxDiscountInr: z.number().nonnegative().nullable().optional().default(null),
  maxUses: z.number().int().positive().nullable().optional().default(null),
  validUntil: z.string().datetime().nullable().optional().default(null),
  isActive: z.boolean().default(true),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING_PAYMENT",
    "CONFIRMED",
    "DESIGN_REVIEW",
    "IN_PRODUCTION",
    "QUALITY_CHECK",
    "PACKED",
    "DISPATCHED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
  ]),
  note: z.string().trim().max(300).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type QuoteOrderInput = z.infer<typeof quoteOrderSchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;
