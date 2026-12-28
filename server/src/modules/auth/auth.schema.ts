import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,18}$/, "Enter a valid phone number")
    .optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{7,18}$/, "Enter a valid phone number")
      .nullable()
      .optional(),
    avatarUrl: z.string().url("Invalid avatar URL").nullable().optional(),
  })
  .strict();

export const addressSchema = z
  .object({
    label: z.string().trim().max(40).nullable().optional(),
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().regex(/^\+?[0-9\s-]{7,18}$/, "Enter a valid phone number"),
    addressLine1: z.string().trim().min(3).max(200),
    addressLine2: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().min(4).max(16),
    country: z.string().trim().min(2).max(60).default("India"),
    isDefault: z.boolean().optional().default(false),
  })
  .strict();

export const updateAddressSchema = addressSchema.partial().strict();

export const assignRoleSchema = z
  .object({
    role: z.enum(["customer", "admin", "production_staff", "order_staff"]),
  })
  .strict();
