/**
 * Validation for custom designs submitted with an order. Shared by the order
 * API and tests. Only structured data is accepted — never data: URLs — so the
 * database stores small JSON plus references to uploaded artwork files.
 */
import { z } from "zod";
import { PLACEMENT_KEYS, getTextFont, round1, type PlacementKey } from "./config";
import { STRICT_HEX_REGEX } from "./colors";

/**
 * Artwork must reference a file produced by /api/upload: the private local
 * artwork route, public local uploads, or the configured cloud storage hosts.
 */
const BASE_ARTWORK_URL =
  /^(\/api\/artwork\/[0-9a-zA-Z_-]+\.(png|jpe?g|webp)|\/api\/artwork\/r2\?key=[^\s"'<>]+|\/uploads\/[0-9a-zA-Z_-]+\/[0-9a-zA-Z_-]+\.(png|jpe?g|webp)|https:\/\/res\.cloudinary\.com\/[^\s"'<>]+|https:\/\/[a-z0-9.-]+\.amazonaws\.com\/[^\s"'<>]+|https:\/\/[a-z0-9.-]+\.r2\.dev\/[^\s"'<>]+)$/i;

export function isAllowedArtworkUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length === 0 || url.length > 500) return false;
  if (url.toLowerCase().split("?")[0].endsWith(".svg")) return false;
  if (BASE_ARTWORK_URL.test(url)) return true;

  const r2PublicBase = (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL)
    ?.trim()
    .replace(/\/+$/, "");
  if (r2PublicBase && url.startsWith(`${r2PublicBase}/`) && !/[\s"'<>]/.test(url)) {
    return true;
  }
  return false;
}

export const customPrintSchema = z
  .object({
    placementKey: z.enum(PLACEMENT_KEYS as unknown as [PlacementKey, ...PlacementKey[]]),
    side: z.enum(["front", "back", "side"]),
    type: z.enum(["image", "text"]),
    artworkUrl: z
      .string()
      .max(500)
      .refine((v) => isAllowedArtworkUrl(v), {
        message: "Artwork URL must reference an authorized District19 upload.",
      })
      .optional(),
    fileName: z.string().max(120).optional(),
    text: z.string().max(60).optional(),
    font: z.string().max(40).optional(),
    color: z.string().regex(STRICT_HEX_REGEX).optional(),
    xCm: z.number().finite().min(0).max(60),
    yCm: z.number().finite().min(0).max(60),
    widthCm: z.number().finite().min(0.5).max(60),
    heightCm: z.number().finite().min(0.1).max(60),
    rotation: z.number().finite().min(-360).max(360),
  })
  .refine((p) => (p.type === "image" ? !!p.artworkUrl : !!p.text && p.text.trim().length > 0), {
    message: "Image prints need an uploaded artwork URL; text prints need text.",
  });

export type CustomPrintPayload = z.infer<typeof customPrintSchema>;

export const customDesignSchema = z.object({
  garmentSlug: z.string().max(80).regex(/^[a-z0-9-]+$/).optional(),
  garmentName: z.string().max(120).optional(),
  gsm: z.number().int().min(100).max(600).optional(),
  colorName: z.string().max(80).optional(),
  colorHex: z.string().regex(STRICT_HEX_REGEX).optional(),
  isCustomColor: z.boolean().optional(),
  prints: z.array(customPrintSchema).max(PLACEMENT_KEYS.length).optional(),
  // Legacy fields from carts created by the previous studio version.
  placement: z.string().max(200).optional(),
  customText: z.string().max(100).optional(),
  fontFamily: z.string().max(60).optional(),
  textColor: z.string().max(20).optional(),
  logoUrl: z.string().max(500).optional(),
});

export type CustomDesignPayload = z.infer<typeof customDesignSchema>;

/** Rejects duplicate placements (one print per placement). */
export function hasDuplicatePlacements(prints: CustomPrintPayload[]): boolean {
  const seen = new Set<string>();
  for (const p of prints) {
    if (seen.has(p.placementKey)) return true;
    seen.add(p.placementKey);
  }
  return false;
}

const PLACEMENT_LABELS: Record<PlacementKey, string> = {
  front_custom: "Front custom size",
  chest: "Front chest",
  brand_logo: "Brand logo",
  back: "Back",
  left_sleeve: "Left sleeve",
  right_sleeve: "Right sleeve",
};

/** Human-readable production note stored on the order item. */
export function describePrintsForProduction(prints: CustomPrintPayload[]): string {
  return prints
    .map((p) => {
      const what =
        p.type === "image"
          ? `image ${p.fileName ? `"${p.fileName}" ` : ""}${p.artworkUrl}`
          : `text "${p.text}" (${getTextFont(p.font).name}, ${p.color ?? "#FFFFFF"})`;
      return (
        `${PLACEMENT_LABELS[p.placementKey]}: ${what}; ` +
        `${round1(p.widthCm)} × ${round1(p.heightCm)} cm, centre (${round1(p.xCm)}, ${round1(p.yCm)}) cm from region top-left, ` +
        `rotation ${Math.round(p.rotation)}°`
      );
    })
    .join("\n")
    .slice(0, 4000);
}
