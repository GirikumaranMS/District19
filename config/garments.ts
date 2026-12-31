/**
 * Canonical single-source-of-truth garment, fabric-weight, and custom colour
 * configuration for Custom Studio, 360° viewer, server pricing, and storefront copy.
 */
import rawMockupsConfig from "@/mockups.config.json";
import type { GarmentKind } from "@/lib/customizer/config";

export type GarmentSlug =
  | "oversized-tee"
  | "regular-tee"
  | "oversized-hoodie"
  | "oversized-sweatshirt";
export type WeightTierLabel = "Light" | "Regular" | "Heavy" | "Extra heavy";

export interface FabricWeightOption {
  gsm: number;
  enabled: boolean;
  /** Signed INR difference vs the garment's default weight (0 = "Included" for default, +/- for others). */
  priceDelta: number;
  description: string;
  isDefault: boolean;
}

export interface GarmentViewSpec {
  raw: string;
  cutout: string;
  mask: string;
  shade: string;
  realPhotos: Record<string, string>;
  garmentBounds: { x: number; y: number; w: number; h: number };
  printArea: { x: number; y: number; w: number; h: number } | null;
  printSizeCm: { widthCm: number; heightCm: number } | null;
}

export interface SleevePrintsConfig {
  enabled: boolean;
  maxWidthCm: number;
  maxHeightCm: number;
  /** Optional bundle price in INR when both sleeves are selected (null = sum individual prices). */
  bundlePrice: number | null;
  /** Normalized printArea rect on the 1:1 left-facing side cutout (null if unavailable). */
  leftPrintArea: { x: number; y: number; w: number; h: number } | null;
  /** Normalized printArea rect on the mirrored right-facing side cutout (null if unavailable). */
  rightPrintArea: { x: number; y: number; w: number; h: number } | null;
}

export interface GarmentRegistryEntry {
  id: GarmentSlug;
  slug: GarmentSlug;
  kind: GarmentKind;
  name: string;
  basePrice: number;
  thumbnail: string;
  views: {
    front: GarmentViewSpec;
    back: GarmentViewSpec;
    side: GarmentViewSpec;
    /** Path to a Draco/meshopt GLB (<= 2 MB) once supplied by owner. Null triggers Path C discrete frames. */
    model360: string | null;
  };
  /** Areas excluded from custom placement on front/back. */
  exclusions: string[];
  defaultWeightGsm: number;
  fabricWeights: FabricWeightOption[];
  sleevePrints: SleevePrintsConfig;
  /** Optional colour-id/name -> list of GSM weights not stocked in that shade. */
  unavailableWeightsByColor?: Record<string, number[]>;
}

export interface CustomColorPolicyConfig {
  /** Additional INR charged for non-preset custom hex colours (0 when owner leaves blank / none). */
  surcharge: number;
  /** Toggle for showing the shade-matching disclaimer below the Custom Studio colour picker. */
  showDisclaimer: boolean;
  disclaimerText: string;
}

export const CUSTOM_COLOR_CONFIG: CustomColorPolicyConfig = {
  surcharge: 0,
  showDisclaimer: false,
  disclaimerText: "Custom colours are matched to the nearest available blank; shade may vary slightly.",
};

/**
 * Derives fabric weight tier label from numeric GSM per garment type:
 * - Tee: <200 Light, 200-239 Regular, 240-269 Heavy, 270+ Extra heavy
 * - Hoodie / Sweatshirt: <300 Regular, 300-349 Heavy, 350+ Extra heavy
 */
export function getWeightTierLabel(
  gsm: number,
  slugOrKind: string | null | undefined = "oversized-tee"
): WeightTierLabel {
  const kind = resolveGarmentKind(slugOrKind);
  if (kind === "hoodie" || kind === "sweatshirt") {
    if (gsm < 300) return "Regular";
    if (gsm < 350) return "Heavy";
    return "Extra heavy";
  }
  if (gsm < 200) return "Light";
  if (gsm < 240) return "Regular";
  if (gsm < 270) return "Heavy";
  return "Extra heavy";
}

/**
 * Returns filled segment count (1..5) for the 5-segment dash bar,
 * scaled proportionally across the garment's configured GSM range.
 */
export function getWeightDashCount(
  gsm: number,
  slugOrKind: string | null | undefined,
  weights?: FabricWeightOption[] | null
): number {
  const list = weights && weights.length > 0 ? weights : getGarmentWeights(slugOrKind);
  if (list.length <= 1) return 4;
  const gsms = list.map((w) => w.gsm);
  const minGsm = Math.min(...gsms);
  const maxGsm = Math.max(...gsms);
  if (maxGsm === minGsm) return 4;
  const ratio = Math.max(0, Math.min(1, (gsm - minGsm) / (maxGsm - minGsm)));
  // Map lowest option -> 2 segments, highest option -> 5 segments so even light weights show visible density
  return Math.max(1, Math.min(5, Math.round(2 + ratio * 3)));
}

export const GARMENTS_REGISTRY: Record<GarmentSlug, GarmentRegistryEntry> = {
  "oversized-tee": {
    id: "oversized-tee",
    slug: "oversized-tee",
    kind: "tee",
    name: "Oversized Tee",
    basePrice: 799,
    thumbnail: rawMockupsConfig.garments.tee.views.front.cutout,
    views: {
      front: rawMockupsConfig.garments.tee.views.front,
      back: rawMockupsConfig.garments.tee.views.back,
      side: rawMockupsConfig.garments.tee.views.side,
      model360: "/models/district19-oversized-tee-cc0.glb",
    },
    exclusions: ["ribbed collar", "sleeve hems", "bottom hem"],
    defaultWeightGsm: 240,
    unavailableWeightsByColor: {},
    sleevePrints: {
      enabled: true,
      maxWidthCm: 7,
      maxHeightCm: 7,
      bundlePrice: null,
      leftPrintArea: { x: 0.435, y: 0.315, w: 0.11, h: 0.11 },
      rightPrintArea: { x: 0.455, y: 0.315, w: 0.11, h: 0.11 },
    },
    fabricWeights: [
      {
        gsm: 180,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Light, breathable everyday jersey, good for warm weather.",
        isDefault: false,
      },
      {
        gsm: 220,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Balanced mid-weight cotton jersey with an easy, relaxed drape.",
        isDefault: false,
      },
      {
        gsm: 240,
        enabled: true,
        priceDelta: 0,
        description: "Dense cotton jersey with a structured boxy silhouette.",
        isDefault: true,
      },
      {
        gsm: 280,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Substantial, thick-hand jersey that holds a crisp boxy shape.",
        isDefault: false,
      },
    ],
  },
  "regular-tee": {
    id: "regular-tee",
    slug: "regular-tee",
    kind: "tee",
    name: "Regular T-shirt",
    basePrice: 599,
    thumbnail: rawMockupsConfig.garments.tee.views.front.cutout,
    views: {
      front: rawMockupsConfig.garments.tee.views.front,
      back: rawMockupsConfig.garments.tee.views.back,
      side: rawMockupsConfig.garments.tee.views.side,
      model360: "/models/district19-oversized-tee-cc0.glb",
    },
    exclusions: ["ribbed collar", "sleeve hems", "bottom hem"],
    defaultWeightGsm: 240,
    unavailableWeightsByColor: {},
    sleevePrints: {
      enabled: true,
      maxWidthCm: 7,
      maxHeightCm: 7,
      bundlePrice: null,
      leftPrintArea: { x: 0.435, y: 0.315, w: 0.11, h: 0.11 },
      rightPrintArea: { x: 0.455, y: 0.315, w: 0.11, h: 0.11 },
    },
    fabricWeights: [
      {
        gsm: 180,
        enabled: true,
        priceDelta: 0,
        description: "Light, breathable everyday jersey, good for warm weather.",
        isDefault: false,
      },
      {
        gsm: 220,
        enabled: true,
        priceDelta: 0,
        description: "Balanced mid-weight cotton jersey with an easy regular drape.",
        isDefault: false,
      },
      {
        gsm: 240,
        enabled: true,
        priceDelta: 0,
        description: "Dense combed cotton jersey with a clean classic fit.",
        isDefault: true,
      },
      {
        gsm: 280,
        enabled: true,
        priceDelta: 0,
        description: "Substantial, thick-hand jersey for structured everyday wear.",
        isDefault: false,
      },
    ],
  },
  "oversized-hoodie": {
    id: "oversized-hoodie",
    slug: "oversized-hoodie",
    kind: "hoodie",
    name: "Oversized Hoodie",
    basePrice: 600,
    thumbnail: rawMockupsConfig.garments.hoodie.views.front.cutout,
    views: {
      front: rawMockupsConfig.garments.hoodie.views.front,
      back: rawMockupsConfig.garments.hoodie.views.back,
      side: rawMockupsConfig.garments.hoodie.views.side,
      model360: null,
    },
    exclusions: ["hood", "drawstrings", "kangaroo pocket", "ribbed cuffs", "bottom hem"],
    defaultWeightGsm: 320,
    unavailableWeightsByColor: {},
    sleevePrints: {
      enabled: true,
      maxWidthCm: 7,
      maxHeightCm: 7,
      bundlePrice: null,
      leftPrintArea: { x: 0.435, y: 0.32, w: 0.11, h: 0.11 },
      rightPrintArea: { x: 0.455, y: 0.32, w: 0.11, h: 0.11 },
    },
    fabricWeights: [
      {
        gsm: 280,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Lighter cotton fleece for milder weather and easy layering.",
        isDefault: false,
      },
      {
        gsm: 320,
        enabled: true,
        priceDelta: 0,
        description: "Mid-heavy cotton fleece with structured drape for daily wear.",
        isDefault: true,
      },
      {
        gsm: 350,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Thick, structured fleece knit built for cooler conditions.",
        isDefault: false,
      },
      {
        gsm: 400,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Our densest fleece knit with a firm, structured silhouette.",
        isDefault: false,
      },
    ],
  },
  "oversized-sweatshirt": {
    id: "oversized-sweatshirt",
    slug: "oversized-sweatshirt",
    kind: "sweatshirt",
    name: "Oversized Sweatshirt",
    basePrice: 500,
    thumbnail: rawMockupsConfig.garments.sweatshirt.views.front.cutout,
    views: {
      front: rawMockupsConfig.garments.sweatshirt.views.front,
      back: rawMockupsConfig.garments.sweatshirt.views.back,
      side: rawMockupsConfig.garments.sweatshirt.views.side,
      model360: null,
    },
    exclusions: ["ribbed crewneck collar", "ribbed cuffs", "bottom waist rib"],
    defaultWeightGsm: 300,
    unavailableWeightsByColor: {},
    sleevePrints: {
      enabled: true,
      maxWidthCm: 7,
      maxHeightCm: 7,
      bundlePrice: null,
      leftPrintArea: { x: 0.445, y: 0.3, w: 0.11, h: 0.11 },
      rightPrintArea: { x: 0.445, y: 0.3, w: 0.11, h: 0.11 },
    },
    fabricWeights: [
      {
        gsm: 260,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Lighter loopback knit, comfortable for indoor wear and layering.",
        isDefault: false,
      },
      {
        gsm: 300,
        enabled: true,
        priceDelta: 0,
        description: "Structured cotton fleece with a clean dropped-shoulder drape.",
        isDefault: true,
      },
      {
        gsm: 330,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Dense cotton fleece offering extra structure and warmth.",
        isDefault: false,
      },
      {
        gsm: 360,
        enabled: true,
        priceDelta: 0, // Owner placeholder (blank -> 0 until supplier confirms)
        description: "Heavy fleece knit with a firm, boxy profile.",
        isDefault: false,
      },
    ],
  },
};

export const GARMENT_LIST: readonly GarmentRegistryEntry[] = [
  GARMENTS_REGISTRY["oversized-tee"],
  GARMENTS_REGISTRY["regular-tee"],
  GARMENTS_REGISTRY["oversized-hoodie"],
  GARMENTS_REGISTRY["oversized-sweatshirt"],
];

export function resolveGarmentSlug(slugOrKind: string | null | undefined): GarmentSlug {
  const s = (slugOrKind || "").toLowerCase();
  if (s.includes("hood")) return "oversized-hoodie";
  if (s.includes("sweat") || s.includes("crew")) return "oversized-sweatshirt";
  if (s.includes("regular")) return "regular-tee";
  return "oversized-tee";
}

export function resolveGarmentKind(slugOrKind: string | null | undefined): GarmentKind {
  const slug = resolveGarmentSlug(slugOrKind);
  if (slug === "oversized-hoodie") return "hoodie";
  if (slug === "oversized-sweatshirt") return "sweatshirt";
  return "tee";
}

export function getGarmentConfig(slugOrKind: string | null | undefined): GarmentRegistryEntry {
  return GARMENTS_REGISTRY[resolveGarmentSlug(slugOrKind)];
}

export function getGarmentBaseGsm(slugOrKind?: string | null): number {
  const cfg = getGarmentConfig(slugOrKind);
  const def = cfg.fabricWeights.find((w) => w.isDefault);
  return def?.gsm ?? cfg.defaultWeightGsm;
}

export function getPrimaryWeightBadgeText(): string {
  const weights = GARMENTS_REGISTRY["oversized-tee"].fabricWeights
    .filter((w) => w.enabled)
    .map((w) => w.gsm);
  if (weights.length > 1) {
    return `${Math.min(...weights)}–${Math.max(...weights)} GSM`;
  }
  return `${getGarmentBaseGsm("oversized-tee")} GSM`;
}

export function getWeightRangeText(slugOrKind?: string | null): string {
  const weights = getGarmentConfig(slugOrKind).fabricWeights
    .filter((w) => w.enabled)
    .map((w) => w.gsm);
  if (weights.length > 1) {
    return `${Math.min(...weights)}–${Math.max(...weights)} GSM`;
  }
  return `${getGarmentBaseGsm(slugOrKind)} GSM`;
}

/** Normalizes either canonical or legacy DB-override weight shape into FabricWeightOption. */
export function normalizeFabricWeightOption(raw: any): FabricWeightOption | null {
  if (!raw || typeof raw !== "object") return null;
  const gsm = Number(raw.gsm);
  if (!Number.isInteger(gsm) || gsm <= 0) return null;
  const enabled =
    typeof raw.enabled === "boolean"
      ? raw.enabled
      : typeof raw.available === "boolean"
        ? raw.available
        : true;
  const rawDelta =
    raw.priceDelta !== undefined ? Number(raw.priceDelta) : Number(raw.priceDiff);
  const priceDelta = Number.isFinite(rawDelta) ? Math.round(rawDelta) : 0;
  return {
    gsm,
    enabled,
    priceDelta,
    description: typeof raw.description === "string" ? raw.description : "",
    isDefault: Boolean(raw.isDefault),
  };
}

export function getGarmentWeights(
  slugOrKind: string | null | undefined,
  overrides?: Record<string, any[]> | null
): FabricWeightOption[] {
  const cfg = getGarmentConfig(slugOrKind);
  const customList = overrides?.[cfg.slug];
  if (Array.isArray(customList) && customList.length > 0) {
    const normalized = customList
      .map((item) => normalizeFabricWeightOption(item))
      .filter((item): item is FabricWeightOption => Boolean(item));
    if (normalized.length > 0) {
      // Ensure exactly one default is marked if an override array omitted isDefault
      if (!normalized.some((w) => w.isDefault)) {
        const matchDef = normalized.find((w) => w.gsm === cfg.defaultWeightGsm);
        if (matchDef) {
          matchDef.isDefault = true;
        } else {
          normalized[0].isDefault = true;
        }
      }
      return normalized;
    }
  }
  return cfg.fabricWeights;
}

export function getWeightOption(
  slugOrKind: string | null | undefined,
  gsm: number,
  overrides?: Record<string, any[]> | null
): FabricWeightOption | null {
  const list = getGarmentWeights(slugOrKind, overrides);
  return list.find((w) => w.gsm === gsm) ?? null;
}

export function getDefaultWeightOption(
  slugOrKind: string | null | undefined,
  overrides?: Record<string, any[]> | null
): FabricWeightOption {
  const list = getGarmentWeights(slugOrKind, overrides);
  return (
    list.find((w) => w.isDefault && w.enabled) ??
    list.find((w) => w.isDefault) ??
    list.find((w) => w.enabled) ??
    list[0]
  );
}

export function normalizeColorRestrictionKey(colorNameOrId: string | null | undefined): string {
  return String(colorNameOrId || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isWeightAvailableForColor(
  slugOrKind: string | null | undefined,
  gsm: number,
  colorNameOrId: string | null | undefined,
  restrictionsOverride?: Record<string, number[]> | null
): boolean {
  const cfg = getGarmentConfig(slugOrKind);
  const map = restrictionsOverride ?? cfg.unavailableWeightsByColor;
  if (!map || !colorNameOrId) return true;
  const normalized = normalizeColorRestrictionKey(colorNameOrId);
  const rawLower = colorNameOrId.trim().toLowerCase();
  const blocked = map[normalized] ?? map[rawLower] ?? map[colorNameOrId];
  if (!Array.isArray(blocked)) return true;
  return !blocked.includes(gsm);
}

export function validateGarmentsConfig(
  registry: Record<GarmentSlug, GarmentRegistryEntry> = GARMENTS_REGISTRY
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const [slug, garment] of Object.entries(registry)) {
    const weights = garment.fabricWeights || [];
    if (weights.length === 0) {
      errors.push(`${slug}: must define at least one fabric weight option.`);
      continue;
    }
    const seen = new Set<number>();
    let defaultCount = 0;
    for (const w of weights) {
      if (!Number.isInteger(w.gsm) || w.gsm <= 0) {
        errors.push(`${slug}: GSM "${w.gsm}" must be a positive integer.`);
      }
      if (seen.has(w.gsm)) {
        errors.push(`${slug}: duplicate GSM "${w.gsm}".`);
      }
      seen.add(w.gsm);
      if (w.isDefault) {
        defaultCount += 1;
        if (!w.enabled) {
          errors.push(`${slug}: default weight ${w.gsm} GSM must be enabled.`);
        }
        if (w.priceDelta !== 0) {
          errors.push(`${slug}: default weight ${w.gsm} GSM must have priceDelta === 0.`);
        }
      }
    }
    if (defaultCount !== 1) {
      errors.push(`${slug}: expected exactly 1 default weight, found ${defaultCount}.`);
    }
    const defOpt = weights.find((w) => w.isDefault);
    if (defOpt && garment.defaultWeightGsm !== defOpt.gsm) {
      errors.push(
        `${slug}: defaultWeightGsm (${garment.defaultWeightGsm}) does not match default option (${defOpt.gsm}).`
      );
    }
  }
  return { valid: errors.length === 0, errors };
}

export function formatWeightPriceDelta(priceDelta: number, isDefault: boolean): string {
  if (isDefault) return "Included";
  if (priceDelta < 0) return `-₹${Math.abs(priceDelta)}`;
  return `+₹${priceDelta}`;
}
