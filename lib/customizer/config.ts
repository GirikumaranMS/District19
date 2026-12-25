/**
 * Custom Studio — shared garment / print-area configuration.
 *
 * Everything here is isomorphic (no DOM, no three.js) so it can be used by the
 * studio UI, the 3D stage, the order API and unit tests alike.
 *
 * Coordinate conventions
 * ----------------------
 * - Print positions are stored in CENTIMETRES inside a side's print region.
 *   Origin = top-left corner of the region as seen by a viewer looking at that
 *   side of the garment; x grows to the viewer's right, y grows downward.
 *   (xCm, yCm) is the CENTRE of the print.
 * - Real-world chest widths and normalized mockup coordinates live in
 *   mockups.config.json (see lib/customizer/mockups.ts).
 */
import rawMockupsConfig from "@/mockups.config.json";
import { getGarmentConfig } from "@/config/garments";

export type PrintSide = "front" | "back" | "side";
export type PlacementKey =
  | "front_custom"
  | "chest"
  | "brand_logo"
  | "back"
  | "left_sleeve"
  | "right_sleeve";
export type GarmentKind = "tee" | "sweatshirt" | "hoodie";

export const PLACEMENT_KEYS: readonly PlacementKey[] = [
  "front_custom",
  "chest",
  "brand_logo",
  "back",
  "left_sleeve",
  "right_sleeve",
];

export function isPlacementKey(value: unknown): value is PlacementKey {
  return typeof value === "string" && (PLACEMENT_KEYS as readonly string[]).includes(value);
}

export function isSleevePlacement(key: PlacementKey): boolean {
  return key === "left_sleeve" || key === "right_sleeve";
}

/**
 * Formats any stored placement key/id for display (orders, invoices, admin),
 * mapping legacy "outer-sleeve" entries cleanly to "Left sleeve (legacy)".
 */
export function formatPlacementDisplayLabel(keyOrId: string, storedLabel?: string | null): string {
  const norm = (keyOrId || "").trim().toLowerCase();
  if (norm === "outer-sleeve" || norm === "outer_sleeve") {
    return "Left sleeve (legacy)";
  }
  if (storedLabel && storedLabel.trim()) return storedLabel;
  switch (norm) {
    case "front_custom":
      return "Front Custom Print";
    case "chest":
      return "Chest Print";
    case "brand_logo":
      return "Brand Logo";
    case "back":
      return "Back Print";
    case "left_sleeve":
    case "left-sleeve":
      return "Left sleeve print";
    case "right_sleeve":
    case "right-sleeve":
      return "Right sleeve print";
    default:
      return keyOrId;
  }
}

/**
 * Parses ?placement= deep links (comma-separated, e.g. "left-sleeve,right-sleeve", "both",
 * or legacy "outer-sleeve" -> "left_sleeve"), ignoring unknown values.
 */
export function resolveDeepLinkPlacements(rawParam: string | null | undefined): PlacementKey[] {
  if (!rawParam) return [];
  const ALIAS_MAP: Record<string, PlacementKey[]> = {
    "01": ["front_custom"],
    "02": ["brand_logo"],
    "03": ["chest"],
    "04": ["back"],
    "05": ["back"],
    "06": ["left_sleeve"],
    "center-chest": ["front_custom"],
    "left-chest": ["brand_logo"],
    "mid-chest-minimal": ["chest"],
    "back-full": ["back"],
    "back-neck": ["back"],
    front_custom: ["front_custom"],
    "front-custom": ["front_custom"],
    chest: ["chest"],
    brand_logo: ["brand_logo"],
    "brand-logo": ["brand_logo"],
    back: ["back"],
    left_sleeve: ["left_sleeve"],
    "left-sleeve": ["left_sleeve"],
    right_sleeve: ["right_sleeve"],
    "right-sleeve": ["right_sleeve"],
    "outer-sleeve": ["left_sleeve"],
    outer_sleeve: ["left_sleeve"],
    "sleeve-hit": ["left_sleeve"],
    both: ["left_sleeve", "right_sleeve"],
    "both-sleeves": ["left_sleeve", "right_sleeve"],
  };

  const out: PlacementKey[] = [];
  for (const token of rawParam.split(",")) {
    const mapped = ALIAS_MAP[token.trim().toLowerCase()];
    if (!mapped) continue;
    for (const k of mapped) {
      if (!out.includes(k)) out.push(k);
    }
  }
  return out;
}

export function garmentKindFromSlug(slug: string | null | undefined): GarmentKind {
  const s = (slug || "").toLowerCase();
  if (s.includes("hood")) return "hoodie";
  if (s.includes("sweat") || s.includes("crew")) return "sweatshirt";
  return "tee";
}

export interface PrintRegion {
  widthCm: number;
  heightCm: number;
}

/**
 * Printable region per garment & side derived from mockups.config.json.
 * Sized so an A3 (29.7 × 42 cm) print fits on tees; hoodie fronts stop above
 * the kangaroo pocket.
 */
export const PRINT_REGIONS: Record<GarmentKind, Record<PrintSide, PrintRegion>> = {
  tee: {
    front: rawMockupsConfig.garments.tee.views.front.printSizeCm!,
    back: rawMockupsConfig.garments.tee.views.back.printSizeCm!,
    side: { widthCm: 7, heightCm: 7 },
  },
  sweatshirt: {
    front: rawMockupsConfig.garments.sweatshirt.views.front.printSizeCm!,
    back: rawMockupsConfig.garments.sweatshirt.views.back.printSizeCm!,
    side: { widthCm: 7, heightCm: 7 },
  },
  hoodie: {
    front: rawMockupsConfig.garments.hoodie.views.front.printSizeCm!,
    back: rawMockupsConfig.garments.hoodie.views.back.printSizeCm!,
    side: { widthCm: 7, heightCm: 7 },
  },
};

export function getSidePrintRegion(kind: GarmentKind): PrintRegion {
  const sp = getGarmentConfig(kind).sleevePrints;
  return { widthCm: sp.maxWidthCm, heightCm: sp.maxHeightCm };
}

export interface PlacementPreset {
  key: PlacementKey;
  label: string;
  shortLabel: string;
  side: PrintSide;
  /** Largest print allowed for this placement (already clamped to the region). */
  maxWidthCm: number;
  maxHeightCm: number;
  /** Default box shown before artwork is added. */
  defaultWidthCm: number;
  defaultHeightCm: number;
  /** Default centre of the box inside the region (cm). */
  defaultXCm: number;
  defaultYCm: number;
  /** Size note shown in the UI, e.g. "25 × 10 cm". */
  sizeNote: string;
}

const MIN_PRINT_CM = 3;

function fitBox(w: number, h: number, maxW: number, maxH: number) {
  const s = Math.min(1, maxW / w, maxH / h);
  return { w: round1(w * s), h: round1(h * s) };
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}

export function getPlacementPreset(key: PlacementKey, kind: GarmentKind): PlacementPreset {
  const regions = PRINT_REGIONS[kind];
  switch (key) {
    case "chest": {
      const r = regions.front;
      const box = fitBox(25, 10, r.widthCm, r.heightCm);
      return {
        key,
        label: "Chest print",
        shortLabel: "Chest",
        side: "front",
        maxWidthCm: Math.min(25, r.widthCm),
        maxHeightCm: Math.min(10, r.heightCm),
        defaultWidthCm: box.w,
        defaultHeightCm: box.h,
        defaultXCm: r.widthCm / 2,
        defaultYCm: 2 + box.h / 2,
        sizeNote: "up to 25 × 10 cm",
      };
    }
    case "brand_logo": {
      const r = regions.front;
      return {
        key,
        label: "Brand logo",
        shortLabel: "Logo",
        side: "front",
        maxWidthCm: 9,
        maxHeightCm: 9,
        defaultWidthCm: 9,
        defaultHeightCm: 9,
        // Wearer's left chest = viewer's right.
        defaultXCm: r.widthCm / 2 + 8.5,
        defaultYCm: 2 + 4.5,
        sizeNote: "up to 9 × 9 cm",
      };
    }
    case "back": {
      const r = regions.back;
      const box = fitBox(21, 29.7, r.widthCm, r.heightCm);
      return {
        key,
        label: "Back print",
        shortLabel: "Back",
        side: "back",
        maxWidthCm: r.widthCm,
        maxHeightCm: r.heightCm,
        defaultWidthCm: box.w,
        defaultHeightCm: box.h,
        defaultXCm: r.widthCm / 2,
        defaultYCm: 2 + box.h / 2,
        sizeNote: `any size up to ${r.widthCm} × ${r.heightCm} cm`,
      };
    }
    case "left_sleeve": {
      const r = getSidePrintRegion(kind);
      const box = fitBox(r.widthCm, r.heightCm, r.widthCm, r.heightCm);
      return {
        key,
        label: "Left sleeve print",
        shortLabel: "Left sleeve",
        side: "side",
        maxWidthCm: r.widthCm,
        maxHeightCm: r.heightCm,
        defaultWidthCm: box.w,
        defaultHeightCm: box.h,
        defaultXCm: r.widthCm / 2,
        defaultYCm: r.heightCm / 2,
        sizeNote: `up to ${r.widthCm} × ${r.heightCm} cm`,
      };
    }
    case "right_sleeve": {
      const r = getSidePrintRegion(kind);
      const box = fitBox(r.widthCm, r.heightCm, r.widthCm, r.heightCm);
      return {
        key,
        label: "Right sleeve print",
        shortLabel: "Right sleeve",
        side: "side",
        maxWidthCm: r.widthCm,
        maxHeightCm: r.heightCm,
        defaultWidthCm: box.w,
        defaultHeightCm: box.h,
        defaultXCm: r.widthCm / 2,
        defaultYCm: r.heightCm / 2,
        sizeNote: `up to ${r.widthCm} × ${r.heightCm} cm`,
      };
    }
    case "front_custom":
    default: {
      const r = regions.front;
      // Wide/short chest print regions (e.g. hoodie 28 × 16 cm below drawstrings) start with a balanced
      // landscape chest box so text placeholders & handles stay legible and unclipped.
      const seedW = r.widthCm > r.heightCm ? 22 : 21;
      const seedH = r.widthCm > r.heightCm ? 13 : 29.7;
      const box = fitBox(seedW, seedH, r.widthCm, r.heightCm);
      return {
        key: "front_custom",
        label: "Custom size",
        shortLabel: "Front",
        side: "front",
        maxWidthCm: r.widthCm,
        maxHeightCm: r.heightCm,
        defaultWidthCm: box.w,
        defaultHeightCm: box.h,
        defaultXCm: r.widthCm / 2,
        defaultYCm: r.widthCm > r.heightCm ? r.heightCm / 2 : 2 + box.h / 2,
        sizeNote: `any size up to ${r.widthCm} × ${r.heightCm} cm`,
      };
    }
  }
}

/** Geometry of one print inside its region (all cm / degrees). */
export interface PrintGeometry {
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  rotation: number;
}

/** Axis-aligned bounding box of a rotated print. */
export function rotatedExtent(widthCm: number, heightCm: number, rotationDeg: number) {
  const r = (rotationDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return { w: widthCm * c + heightCm * s, h: widthCm * s + heightCm * c };
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * Normalises rotation to (-180, 180], enforces placement size limits and keeps
 * the (rotated) print fully inside the region. Aspect ratio is preserved.
 */
export function clampPrint(g: PrintGeometry, preset: PlacementPreset, region: PrintRegion): PrintGeometry {
  let rotation = ((g.rotation % 360) + 360) % 360;
  if (rotation > 180) rotation -= 360;

  let w = Math.max(0.1, g.widthCm);
  let h = Math.max(0.1, g.heightCm);
  const aspect = h / w;

  // Placement max (unrotated).
  let scale = Math.min(1, preset.maxWidthCm / w, preset.maxHeightCm / h);
  w *= scale;
  h *= scale;

  // Minimum: longest side at least MIN_PRINT_CM (never beyond the placement max).
  const longest = Math.max(w, h);
  if (longest < MIN_PRINT_CM) {
    const grow = Math.min(MIN_PRINT_CM / longest, preset.maxWidthCm / w, preset.maxHeightCm / h);
    if (grow > 1) {
      w *= grow;
      h *= grow;
    }
  }

  // Rotated extent must fit the region.
  const ext = rotatedExtent(w, h, rotation);
  scale = Math.min(1, region.widthCm / ext.w, region.heightCm / ext.h);
  w *= scale;
  h = w * aspect;

  const fin = rotatedExtent(w, h, rotation);
  const halfW = fin.w / 2;
  const halfH = fin.h / 2;
  const xCm = clamp(g.xCm, halfW, Math.max(halfW, region.widthCm - halfW));
  const yCm = clamp(g.yCm, halfH, Math.max(halfH, region.heightCm - halfH));

  return { xCm, yCm, widthCm: w, heightCm: h, rotation };
}

/**
 * Fits artwork with the given pixel aspect inside an existing box, keeping the
 * box centre. Used when artwork is added to a placeholder the user already sized.
 */
export function fitArtworkToBox(
  box: PrintGeometry,
  naturalWidth: number,
  naturalHeight: number
): PrintGeometry {
  const aspect = naturalHeight / Math.max(1, naturalWidth);
  let w = box.widthCm;
  let h = w * aspect;
  if (h > box.heightCm) {
    h = box.heightCm;
    w = h / aspect;
  }
  return { ...box, widthCm: w, heightCm: h };
}

/** Effective print resolution of raster artwork at its printed width. */
export function effectiveDpi(naturalWidthPx: number, widthCm: number) {
  if (widthCm <= 0) return 0;
  return Math.round(naturalWidthPx / (widthCm / 2.54));
}

export type DpiQuality = "great" | "ok" | "low";

export function dpiQuality(dpi: number): DpiQuality {
  if (dpi >= 200) return "great";
  if (dpi >= 120) return "ok";
  return "low";
}

/** Fonts for text prints. `css` is a canvas/CSS font-family stack (system fonts only, no network). */
export const TEXT_FONTS = [
  { key: "grotesk", name: "Heavy Grotesk", css: '"Arial Black", "Helvetica Neue", Arial, sans-serif', weight: 900, uppercase: true, tracking: 0.04 },
  { key: "mono", name: "Industrial Mono", css: '"Courier New", ui-monospace, Menlo, monospace', weight: 700, uppercase: true, tracking: 0.02 },
  { key: "serif", name: "Editorial Serif", css: 'Georgia, "Times New Roman", serif', weight: 700, uppercase: false, tracking: 0 },
  { key: "minimal", name: "Modern Minimal", css: '"Helvetica Neue", Arial, sans-serif', weight: 300, uppercase: true, tracking: 0.18 },
] as const;

export type TextFontKey = (typeof TEXT_FONTS)[number]["key"];

export function getTextFont(key: string | undefined) {
  return TEXT_FONTS.find((f) => f.key === key) ?? TEXT_FONTS[0];
}

export const TEXT_COLORS = ["#FFFFFF", "#111111", "#C41E3A", "#F59E0B", "#10B981", "#2563EB"] as const;

export const MAX_TEXT_LENGTH = 40;
