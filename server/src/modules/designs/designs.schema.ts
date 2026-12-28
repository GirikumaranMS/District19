import { z } from "zod";

export const printSurfaceSchema = z.enum(["front", "back", "left_sleeve", "right_sleeve"]);

const assetRefSchema = z.object({
  path: z.string().min(1),
  bucket: z.string().min(1),
  url: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().int().positive().nullable().optional().default(null),
  height: z.number().int().positive().nullable().optional().default(null),
  originalName: z.string().min(1),
});

const dpiWarningSchema = z.object({
  objectId: z.string().min(1),
  surface: printSurfaceSchema,
  effectiveDpi: z.number().nonnegative(),
  recommendedDpi: z.number().positive(),
  severity: z.enum(["warning", "critical"]),
  message: z.string().min(1),
});

export const createDesignSchema = z.object({
  productId: z.string().uuid("Valid garment product ID is required"),
  title: z.string().trim().min(1).max(120).default("Untitled Design"),
  garmentColor: z.string().trim().min(1).max(60).default("Obsidian Black"),
  garmentSize: z
    .enum(["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"])
    .default("L"),
  canvasJson: z.record(z.unknown()),
  viewConfigs: z.record(z.unknown()).optional().default({}),
  assetRefs: z.array(assetRefSchema).optional().default([]),
  dpiWarnings: z.array(dpiWarningSchema).optional().default([]),
  previewDataUrl: z.string().max(4_000_000).optional(),
  previewUrl: z.string().url().optional(),
});

export const updateDesignSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  garmentColor: z.string().trim().min(1).max(60).optional(),
  garmentSize: z.enum(["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"]).optional(),
  isArchived: z.boolean().optional(),
});

export const saveDesignVersionSchema = z.object({
  schemaVersion: z.number().int().min(1).max(10).default(1),
  canvasJson: z.record(z.unknown()),
  viewConfigs: z.record(z.unknown()).optional().default({}),
  assetRefs: z.array(assetRefSchema).optional().default([]),
  dpiWarnings: z.array(dpiWarningSchema).optional().default([]),
  previewDataUrl: z.string().max(4_000_000).optional(),
  previewUrl: z.string().url().optional(),
});

export const exportProductionSchema = z.object({
  versionId: z.string().uuid().optional(),
  surfaces: z
    .array(
      z.object({
        surface: printSurfaceSchema,
        pngDataUrl: z
          .string()
          .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "Production export must be a valid PNG data URL"),
        widthCm: z.number().positive().max(100),
        heightCm: z.number().positive().max(120),
        dpi: z.number().int().min(72).max(600).default(300),
      })
    )
    .min(1, "At least one printable surface must be exported")
    .max(4),
});

export type CreateDesignInput = z.infer<typeof createDesignSchema>;
export type UpdateDesignInput = z.infer<typeof updateDesignSchema>;
export type SaveDesignVersionInput = z.infer<typeof saveDesignVersionSchema>;
export type ExportProductionInput = z.infer<typeof exportProductionSchema>;
