/**
 * Canonical Single Source of Truth for District19 Print Placement Zones (01-06),
 * visibility windows, 360° best-view angles, oversized Fit Details callouts,
 * and Custom Studio deep-link / placement defaults.
 *
 * Shared by:
 *  - <PrintPlacement360 /> & <KnowYourPrint /> (homepage 360° showcase)
 *  - Custom Studio (?zone=01..06&garment=...&colour=...)
 *  - lib/customizer/config.ts & lib/customizer/mockups.ts
 */
import type { PlacementKey, PrintSide } from "@/lib/customizer/config";

export type PrintZoneId = "01" | "02" | "03" | "04" | "05" | "06";
export type PrintZoneSlug =
  | "center-chest"
  | "left-chest"
  | "mid-chest-minimal"
  | "back-full"
  | "back-neck"
  | "sleeve-hit";
export type PrintZoneSide = "front" | "back" | "sleeve";

export interface AngleWindow {
  /** Inclusive start angle in [0, 360). May be > max when wrapping past 0°. */
  min: number;
  /** Inclusive end angle in [0, 360). */
  max: number;
  /** Optional symmetric twin angle window (e.g. left & right sleeve at 90° and 270°). */
  symmetric?: { min: number; max: number };
}

export interface StudioZoneDefaults {
  garmentSlug: "oversized-tee";
  placementKey: PlacementKey;
  side: PrintSide;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
}

export interface PrintZoneConfig {
  id: PrintZoneId;
  slug: PrintZoneSlug;
  side: PrintZoneSide;
  label: string;
  title: string;
  shortTitle: string;
  description: string;
  maxWidthCm: number;
  maxHeightCm: number;
  dimensionsLabel: string;
  optimalFor: string;
  methods: string[];
  /** Best viewing azimuth in degrees [0, 360) for this zone. */
  bestAngleDeg: number;
  /** Optional symmetric angle (e.g. 270° opposite sleeve to 90°). */
  alternateAngleDeg?: number;
  /** Angle window where the print boundary faces the camera cleanly. */
  visibleWindowDeg: AngleWindow;
  /** Studio placement key and initial rectangle inside the garment print region. */
  studioDefaults: StudioZoneDefaults;
}

export interface FitDetailCallout {
  id: "dropped-shoulder" | "thick-rib-collar" | "boxy-body" | "heavyweight-cotton";
  number: string;
  title: string;
  badge: string;
  measurement: string;
  description: string;
  bestAngleDeg: number;
  /** Normalized position [0..1] on the 1:1 front stage. */
  anchor: { x: number; y: number };
  labelPos: { x: number; y: number };
}

export const OVERSIZED_TEE_FIT_SPECS = {
  /** Flat chest measurement across our canonical Size L blank (matching mockups.config.json). */
  boxyChestFlatCm: 62,
  /** Full chest circumference range from size-guide/page.tsx (XS 96 cm to XXL 121 cm, L 111 cm). */
  sizeChartReferenceCm: "96–121 cm chest (XS–XXL)",
  shoulderDropCm: "6–8 cm",
  ribCollarThickness: '1.25" / 3.2 cm',
  gsmHeadline: "240–250 GSM",
  studioGsmRange: "180–280 GSM",
} as const;

export const PRINT_ZONES: readonly PrintZoneConfig[] = [
  {
    id: "01",
    slug: "center-chest",
    side: "front",
    label: "ZONE 01 · FRONT",
    title: "Center Chest Graphic",
    shortTitle: "Center Chest",
    description:
      "The classic oversized front chest placement across our 62 cm wide boxy torso. Balanced below the thick ribbed collar to hold visibility even under open layering.",
    maxWidthCm: 28,
    maxHeightCm: 32,
    dimensionsLabel: "28 × 32 cm max",
    optimalFor: "Bold typography, streetwear graphics, album artwork.",
    methods: ["Direct Digital Print"],
    bestAngleDeg: 0,
    visibleWindowDeg: { min: 305, max: 55 },
    studioDefaults: {
      garmentSlug: "oversized-tee",
      placementKey: "front_custom",
      side: "front",
      xCm: 16,
      yCm: 18,
      widthCm: 28,
      heightCm: 32,
    },
  },
  {
    id: "02",
    slug: "left-chest",
    side: "front",
    label: "ZONE 02 · FRONT",
    title: "Left Chest Pocket Hit",
    shortTitle: "Left Chest",
    description:
      "Subtle, understated crest positioned above the wearer's left chest. Clean minimal front pairing when the back carries a full-canvas artwork.",
    maxWidthCm: 9,
    maxHeightCm: 9,
    dimensionsLabel: "9 × 9 cm max",
    optimalFor: "Brand logos, emblems, initials, minimal cyber crests.",
    methods: ["Direct Digital Print"],
    bestAngleDeg: 0,
    visibleWindowDeg: { min: 305, max: 55 },
    studioDefaults: {
      garmentSlug: "oversized-tee",
      placementKey: "brand_logo",
      side: "front",
      xCm: 24.5,
      yCm: 6.5,
      widthCm: 9,
      heightCm: 9,
    },
  },
  {
    id: "03",
    slug: "mid-chest-minimal",
    side: "front",
    label: "ZONE 03 · FRONT",
    title: "Upper Chest Bar",
    shortTitle: "Upper Chest",
    description:
      "High-chest horizontal strip positioned just below the thick ribbed collar. Built for clean streetwear typography and coordinate marks.",
    maxWidthCm: 12,
    maxHeightCm: 5,
    dimensionsLabel: "12 × 5 cm",
    optimalFor: "Horizontal typographic slogans, coordinates, district markers.",
    methods: ["Direct Digital Print"],
    bestAngleDeg: 0,
    visibleWindowDeg: { min: 305, max: 55 },
    studioDefaults: {
      garmentSlug: "oversized-tee",
      placementKey: "chest",
      side: "front",
      xCm: 16,
      yCm: 4.5,
      widthCm: 12,
      heightCm: 5,
    },
  },
  {
    id: "04",
    slug: "back-full",
    side: "back",
    label: "ZONE 04 · BACK",
    title: "Full Back Print",
    shortTitle: "Full Back",
    description:
      "Expansive back canvas spanning across the drop-shoulder blades down to mid-torso, proportional to our straight 62 cm boxy silhouette.",
    maxWidthCm: 32,
    maxHeightCm: 42,
    dimensionsLabel: "32 × 42 cm max",
    optimalFor: "Maximalist streetwear artwork, brand manifesto, capsule drops.",
    methods: ["Direct Digital Print"],
    bestAngleDeg: 180,
    visibleWindowDeg: { min: 125, max: 235 },
    studioDefaults: {
      garmentSlug: "oversized-tee",
      placementKey: "back",
      side: "back",
      xCm: 16,
      yCm: 20.5,
      widthCm: 28,
      heightCm: 37,
    },
  },
  {
    id: "05",
    slug: "back-neck",
    side: "back",
    label: "ZONE 05 · BACK",
    title: "Nape Tag",
    shortTitle: "Nape Tag",
    description:
      "Precision nape placement right beneath the back collar ribbing. Subtle collector branding with zero seam interference.",
    maxWidthCm: 6,
    maxHeightCm: 4,
    dimensionsLabel: "6 × 4 cm",
    optimalFor: "Edition numbering, micro-logos, year tags, collector marks.",
    methods: ["Direct Digital Print"],
    bestAngleDeg: 180,
    visibleWindowDeg: { min: 125, max: 235 },
    studioDefaults: {
      garmentSlug: "oversized-tee",
      placementKey: "back",
      side: "back",
      xCm: 16,
      yCm: 2.5,
      widthCm: 6,
      heightCm: 4,
    },
  },
  {
    id: "06",
    slug: "sleeve-hit",
    side: "sleeve",
    label: "ZONE 06 · SLEEVE",
    title: "Sleeve Hit",
    shortTitle: "Sleeve Hit",
    description:
      "Centred on the wide mid-bicep dropped sleeve below the 6–8 cm shoulder drop seam. Crisp profile visibility from every side angle.",
    maxWidthCm: 7,
    maxHeightCm: 7,
    dimensionsLabel: "7 × 7 cm",
    optimalFor: "Emblems, patch icons, coordinate stamps, arm badges.",
    methods: ["Direct Digital Print"],
    bestAngleDeg: 90,
    alternateAngleDeg: 270,
    visibleWindowDeg: {
      min: 45,
      max: 135,
      symmetric: { min: 225, max: 315 },
    },
    studioDefaults: {
      garmentSlug: "oversized-tee",
      placementKey: "left_sleeve",
      side: "side",
      xCm: 3.5,
      yCm: 3.5,
      widthCm: 7,
      heightCm: 7,
    },
  },
] as const;

export const FIT_DETAIL_CALLOUTS: readonly FitDetailCallout[] = [
  {
    id: "dropped-shoulder",
    number: "A",
    title: "Dropped Shoulder",
    badge: "6–8 cm seam drop",
    measurement: `${OVERSIZED_TEE_FIT_SPECS.shoulderDropCm} drop seam`,
    description: "Seam sits 6–8 cm past the natural shoulder edge for an effortless relaxed drape.",
    bestAngleDeg: 0,
    anchor: { x: 0.215, y: 0.225 },
    labelPos: { x: 0.14, y: 0.14 },
  },
  {
    id: "thick-rib-collar",
    number: "B",
    title: "Thick Rib Collar",
    badge: '1.25" high-density rib',
    measurement: OVERSIZED_TEE_FIT_SPECS.ribCollarThickness,
    description: "Heavy reinforced ribbed neckline engineered not to bacon or lose structure.",
    bestAngleDeg: 0,
    anchor: { x: 0.5, y: 0.15 },
    labelPos: { x: 0.84, y: 0.13 },
  },
  {
    id: "boxy-body",
    number: "C",
    title: "Boxy Body",
    badge: `${OVERSIZED_TEE_FIT_SPECS.boxyChestFlatCm} cm flat chest`,
    measurement: `${OVERSIZED_TEE_FIT_SPECS.boxyChestFlatCm} cm boxy torso (${OVERSIZED_TEE_FIT_SPECS.sizeChartReferenceCm})`,
    description: "Wide straight-cut torso with zero waist taper and wide mid-bicep sleeves.",
    bestAngleDeg: 0,
    anchor: { x: 0.5, y: 0.47 },
    labelPos: { x: 0.15, y: 0.54 },
  },
  {
    id: "heavyweight-cotton",
    number: "D",
    title: "Heavyweight Cotton",
    badge: `${OVERSIZED_TEE_FIT_SPECS.gsmHeadline} knit`,
    measurement: `${OVERSIZED_TEE_FIT_SPECS.gsmHeadline} heavyweight cotton (${OVERSIZED_TEE_FIT_SPECS.studioGsmRange} in Studio)`,
    description: "Substantial combed cotton jersey that holds sharp prints and structured fold.",
    bestAngleDeg: 0,
    anchor: { x: 0.65, y: 0.72 },
    labelPos: { x: 0.83, y: 0.76 },
  },
] as const;

export function getPrintZoneById(idOrSlug: string | null | undefined): PrintZoneConfig | undefined {
  const norm = (idOrSlug || "").trim().toLowerCase();
  if (!norm) return undefined;
  return PRINT_ZONES.find(
    (z) => z.id === norm || z.slug === norm || z.id === norm.padStart(2, "0")
  );
}

export function buildZoneStudioUrl(
  zone: PrintZoneConfig,
  colour: string = "black",
  garmentSlug: string = "oversized-tee"
): string {
  const params = new URLSearchParams({
    zone: zone.id,
    garment: garmentSlug,
    colour,
  });
  return `/customize?${params.toString()}`;
}

function inArc(deg: number, min: number, max: number): boolean {
  const norm = ((deg % 360) + 360) % 360;
  if (min <= max) return norm >= min && norm <= max;
  return norm >= min || norm <= max;
}

export function isAngleInZoneWindow(deg: number, windowDeg: AngleWindow): boolean {
  if (inArc(deg, windowDeg.min, windowDeg.max)) return true;
  if (windowDeg.symmetric && inArc(deg, windowDeg.symmetric.min, windowDeg.symmetric.max)) {
    return true;
  }
  return false;
}
