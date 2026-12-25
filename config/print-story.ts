/**
 * Config-driven 360° Print Story beats, zone/method lookups, colour luminance
 * selector, and progressive frame helpers for <PrintStory360 />.
 */
import {
  PRINT_ZONES,
  buildZoneStudioUrl,
  getPrintZoneById,
  type PrintZoneConfig,
  type PrintZoneId,
} from "@/config/print-zones";

export type StoryBeatType = "intro" | "chapter" | "cta";
export type StoryCaptionSide = "left" | "right";

export interface PrintStoryBeat {
  id: string;
  type: StoryBeatType;
  angleStart: number;
  angleEnd: number;
  targetAngle: number;
  side: StoryCaptionSide;
  chipLabel: string;
  pill: string;
  title: string;
  line: string;
  zoneIds: readonly PrintZoneId[];
}

export const STORY_SKIP_LINK_TEXT = "Skip the rotating tee";
export const STORY_SCROLL_HINT_TEXT = "Move down the page to rotate";

export const STORY_RECOMMENDED_METHODS: readonly string[] = Array.from(
  new Set(PRINT_ZONES.flatMap((z) => z.methods))
);

export const FALLBACK_STORY_PLACEHOLDER =
  "data:image/webp;base64,UklGRp4BAABXRUJQVlA4WAoAAAAQAAAAFwAAFwAAQUxQSBoBAAANuTJE9D80khRAciTHW/b/P92V92PQDyIZc+og+9pJyEtJgk6CLNBpiZiACTiJz37mrU88tjhFvhHvfGokN4hASK8BZkTYuTUVvPSSv0KAZskrVivI3YVH3Rog9EIvuiauKE6Z0SLHF/56rn3g01BP/nQHAr12uweLSQTCNWncAgUXasyWHQAk7+wqCnBwnmWOT3zhM/d2xzbJ8h+/H9UNwNv7xviilMva579fpgQAQmGwKocTFTkFVtg8pqcjiiiN4P8Fq8uDFQKA3fAlsT5QpWZ5kN7YrQOdolAMBySu8zKwOgBSHlgfRncGqB2K4hp2Txqz6DFmyxBXudwsSCerMhFYTcdAsgcqU9g0rMoSgPXCjRBV7lSYYS1WUDggXgAAABAEAJ0BKhgAGAA+0VamS6gko6GoDVEAGglpAAAud+QUkaZ9KQ75XqgAAP7w1wMdcJZ8Yn7H2zVRt5a1/fbf0MkqiaJIrLoW4ArRAoXddh9d4q3GIHoyx7LbuAAAAAA=";

export const PRINT_STORY_BEATS: readonly PrintStoryBeat[] = [
  {
    id: "intro",
    type: "intro",
    angleStart: 0,
    angleEnd: 12,
    targetAngle: 0,
    side: "left",
    chipLabel: "OVERVIEW",
    pill: "PLACEMENT MAP",
    title: "KNOW YOUR PRINT PLACEMENT",
    line: "Six zones, measured for our 240–250 GSM boxy oversized fit. Scroll on and the garment rotates with you.",
    zoneIds: [],
  },
  {
    id: "front-chest",
    type: "chapter",
    angleStart: 12,
    angleEnd: 62,
    targetAngle: 20,
    side: "right",
    chipLabel: "FRONT",
    pill: "01",
    title: "Chest zones",
    line: "Statement, minimal or pocket-sized: three ways to place the front artwork.",
    zoneIds: ["01", "02", "03"],
  },
  {
    id: "outer-sleeve",
    type: "chapter",
    angleStart: 62,
    angleEnd: 135,
    targetAngle: 90,
    side: "left",
    chipLabel: "SLEEVE",
    pill: "02",
    title: "Sleeve zone",
    line: "A compact spot on the outer sleeve for icons and small marks.",
    zoneIds: ["06"],
  },
  {
    id: "full-back",
    type: "chapter",
    angleStart: 135,
    angleEnd: 225,
    targetAngle: 170,
    side: "right",
    chipLabel: "BACK",
    pill: "03",
    title: "Back zones",
    line: "The widest canvas on the tee, with a smaller spot at the collar.",
    zoneIds: ["04", "05"],
  },
  {
    id: "fit-fabric",
    type: "chapter",
    angleStart: 225,
    angleEnd: 285,
    targetAngle: 250,
    side: "left",
    chipLabel: "FIT & FABRIC",
    pill: "04",
    title: "Fit and fabric",
    line: "Boxy, dropped-shoulder cut in 240–250 GSM cotton, the base every zone is measured on.",
    zoneIds: [],
  },
  {
    id: "print-methods",
    type: "chapter",
    angleStart: 285,
    angleEnd: 342,
    targetAngle: 310,
    side: "right",
    chipLabel: "METHODS",
    pill: "05",
    title: "Print methods",
    line: "Each zone lists the print techniques that suit it best.",
    zoneIds: [],
  },
  {
    id: "cta",
    type: "cta",
    angleStart: 342,
    angleEnd: 360.01,
    targetAngle: 360,
    side: "left",
    chipLabel: "STUDIO",
    pill: "STUDIO",
    title: "Try a placement",
    line: "Choose a zone in the studio and preview your artwork on the tee.",
    zoneIds: ["01"],
  },
] as const;

export function resolveBeatZones(beat: PrintStoryBeat): PrintZoneConfig[] {
  return beat.zoneIds
    .map((id) => getPrintZoneById(id))
    .filter((z): z is PrintZoneConfig => Boolean(z));
}

export function getStoryBeatsForFit(fit: "regular" | "oversized" = "regular"): readonly PrintStoryBeat[] {
  if (fit === "oversized") return PRINT_STORY_BEATS;
  return PRINT_STORY_BEATS.filter((b) => b.id !== "fit-fabric");
}

export function getActiveStoryBeat(
  angleDeg: number,
  beats: readonly PrintStoryBeat[] = PRINT_STORY_BEATS
): PrintStoryBeat {
  const clamped = Math.max(0, Math.min(360, angleDeg));
  for (const beat of beats) {
    if (clamped >= beat.angleStart && clamped < beat.angleEnd) {
      return beat;
    }
  }
  return beats[beats.length - 1];
}

/** Maps normalised scroll progress [0..1] to discrete turntable frame index, returning 0 at p=1. */
export function storyProgressToFrame(progress: number, count: number): number {
  if (count <= 1) return 0;
  const p = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
  return Math.round(p * count) % count;
}

/**
 * First loads frame 0 and every 10th frame (< 400KB initial budget), then fills in remaining
 * frames cleanly for smooth scrub responsiveness. Each index appears once.
 */
export function storyProgressiveLoadOrder(count: number): number[] {
  if (count <= 0) return [];
  const seen = new Set<number>();
  const order: number[] = [];
  const push = (i: number) => {
    const idx = ((i % count) + count) % count;
    if (!seen.has(idx)) {
      seen.add(idx);
      order.push(idx);
    }
  };

  for (let i = 0; i < count; i += 10) push(i);
  for (let i = 0; i < count; i += 2) push(i);
  for (let i = 0; i < count; i++) push(i);
  return order;
}

/** Picks the lightest-toned colour set by perceptual luminance so garments pop cleanly on black. */
export function pickLightestColourId<T extends { id: string; swatchHex: string }>(
  colours: readonly T[]
): string {
  if (!colours || colours.length === 0) return "black";
  let best = colours[0];
  let bestLuma = -1;
  for (const c of colours) {
    const hex = (c.swatchHex || "#000000").replace("#", "");
    if (/^[0-9a-fA-F]{6}$/.test(hex)) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > bestLuma) {
        bestLuma = luma;
        best = c;
      }
    }
  }
  return best.id;
}

export function buildStoryStudioHref(
  beat: PrintStoryBeat,
  colour: string = "black"
): string {
  const zone = getPrintZoneById(beat.zoneIds[0]) || PRINT_ZONES[0];
  return buildZoneStudioUrl(zone, colour, "oversized-tee");
}

export function formatStoryCanvasAriaLabel(deg: number): string {
  const rounded = Math.round(deg) % 360;
  return `Oversized t-shirt turning through a full rotation, now at ${rounded} degrees`;
}
