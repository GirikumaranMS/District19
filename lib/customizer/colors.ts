/**
 * Custom Studio & Server colour helpers — 7 preset swatches, strict hex validation,
 * nearest human-readable streetwear colour naming, and safe recent-colour storage.
 */

export interface StudioColorOption {
  name: string;
  hex: string;
  isCustom?: boolean;
}

export const PRESET_COLORS: readonly StudioColorOption[] = [
  { name: "Green", hex: "#1B4D3E" },
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#F8F9FA" },
  { name: "Red", hex: "#C41E3A" },
  { name: "Brown", hex: "#5C4033" },
  { name: "Navy", hex: "#1B263B" },
  { name: "Maroon", hex: "#800000" },
] as const;

export const STRICT_HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

const RECENT_CUSTOM_COLORS_KEY = "d19_recent_custom_colors_v1";
const MAX_RECENT_COLORS = 5;

const NAMED_SWATCHES: Array<[string, number, number, number]> = [
  ["Obsidian Black", 17, 17, 17],
  ["Charcoal", 44, 44, 46],
  ["Slate Grey", 100, 116, 139],
  ["Ash Grey", 178, 180, 184],
  ["Off White", 245, 245, 242],
  ["Bone", 232, 224, 210],
  ["Cream", 244, 236, 216],
  ["Forest Green", 58, 95, 75],
  ["Hunter Green", 27, 77, 62],
  ["Olive", 85, 107, 47],
  ["Sage Green", 135, 160, 135],
  ["Emerald", 16, 128, 86],
  ["Mint", 134, 212, 176],
  ["Acid Lime", 190, 242, 100],
  ["Teal", 20, 118, 120],
  ["Cyan", 34, 184, 207],
  ["Sky Blue", 116, 185, 235],
  ["Cobalt Blue", 37, 99, 235],
  ["Royal Blue", 29, 78, 216],
  ["Midnight Navy", 27, 38, 59],
  ["Indigo", 67, 56, 202],
  ["Violet", 124, 58, 237],
  ["Plum", 107, 33, 108],
  ["Lavender", 196, 181, 253],
  ["Magenta", 217, 70, 239],
  ["Rose", 225, 29, 72],
  ["Blush Pink", 244, 166, 184],
  ["Crimson", 196, 30, 58],
  ["Maroon", 128, 0, 0],
  ["Burgundy", 109, 22, 43],
  ["Rust", 168, 66, 36],
  ["Terracotta", 196, 98, 66],
  ["Burnt Orange", 217, 119, 6],
  ["Amber", 245, 158, 11],
  ["Mustard", 212, 160, 23],
  ["Sand", 194, 178, 128],
  ["Khaki", 163, 146, 108],
  ["Espresso", 60, 38, 28],
  ["Chestnut", 92, 64, 51],
  ["Taupe", 139, 125, 112],
];

export function isValidHexColor(hex: unknown): hex is string {
  return typeof hex === "string" && STRICT_HEX_REGEX.test(hex.trim());
}

export function normalizeHexColor(input: string): string | null {
  const raw = input.trim().replace(/^#?/, "#");
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (STRICT_HEX_REGEX.test(raw)) {
    return raw.toUpperCase();
  }
  return null;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) || "#111111";
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

export function nearestColorName(hex: string): string {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return "Custom";

  const preset = PRESET_COLORS.find((c) => c.hex.toUpperCase() === normalized);
  if (preset) return preset.name;

  const [r, g, b] = hexToRgbTuple(normalized);
  let bestName = "Custom Shade";
  let bestDist = Infinity;

  for (const [name, nr, ng, nb] of NAMED_SWATCHES) {
    // Weighted perceptual RGB distance
    const rMean = (r + nr) / 2;
    const dr = r - nr;
    const dg = g - ng;
    const db = b - nb;
    const dist =
      (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestName = name;
    }
  }
  return bestName;
}

export function formatCustomColorName(hex: string): string {
  const normalized = normalizeHexColor(hex) || "#111111";
  return `Custom - ${normalized} (${nearestColorName(normalized)})`;
}

export function formatColorHeaderLabel(color: StudioColorOption | null | undefined): string {
  if (!color) return "";
  if (color.isCustom) {
    return formatCustomColorName(color.hex);
  }
  return color.name;
}

export function loadRecentCustomColors(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_CUSTOM_COLORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && isValidHexColor(item))
      .map((item) => item.toUpperCase())
      .slice(0, MAX_RECENT_COLORS);
  } catch {
    return [];
  }
}

export function saveRecentCustomColor(hex: string): string[] {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return loadRecentCustomColors();
  const existing = loadRecentCustomColors().filter((c) => c !== normalized);
  const next = [normalized, ...existing].slice(0, MAX_RECENT_COLORS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(RECENT_CUSTOM_COLORS_KEY, JSON.stringify(next));
    } catch {
      /* ignore storage quota / privacy mode failures */
    }
  }
  return next;
}
