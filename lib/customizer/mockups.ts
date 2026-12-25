/**
 * Typed accessors and cm-to-normalized coordinate helpers backed by config/garments.ts
 * and mockups.config.json (zones). Isomorphic (no DOM), shared by <GarmentMockup>,
 * <KnowYourPrint>, Custom Studio, and tests.
 */
import rawConfig from "@/mockups.config.json";
import { getGarmentConfig } from "@/config/garments";
import type { GarmentKind, PrintSide } from "./config";

export type MockupView = "front" | "back" | "side";

export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MockupViewConfig {
  raw: string;
  cutout: string;
  mask: string;
  shade: string;
  realPhotos: Record<string, string>;
  garmentBounds: NormalizedRect;
  printArea: NormalizedRect | null;
  printSizeCm: { widthCm: number; heightCm: number } | null;
}

export interface GarmentMockupConfig {
  label: string;
  chestWidthCm: number;
  torsoWidthNorm: number;
  views: Record<MockupView, MockupViewConfig>;
}

export interface Surface3DAnchor {
  localX: number;
  centerY: number;
  radiusZ: number;
  normalX: number;
  normalZ: number;
  symmetricSide?: boolean;
  boxW: number;
  boxH: number;
  labelBiasX: number;
  labelBiasY: number;
}

export interface PlacementZoneSpec {
  id: string;
  number: string;
  name: string;
  view: MockupView;
  anchor: { x: number; y: number };
  labelPos: { x: number; y: number };
  boxNorm: NormalizedRect;
  surface3d: Surface3DAnchor;
  dimensions: string;
  recommendedTechniques: string[];
  bestFor: string;
  description: string;
}

export const MOCKUPS_CONFIG = rawConfig as {
  version: number;
  imageSize: { width: number; height: number };
  garments: Record<GarmentKind, GarmentMockupConfig>;
  placementZones: PlacementZoneSpec[];
};

export function getGarmentMockupConfig(kind: GarmentKind): GarmentMockupConfig {
  return MOCKUPS_CONFIG.garments[kind];
}

export function getMockupViewConfig(kind: GarmentKind, view: MockupView): MockupViewConfig {
  return MOCKUPS_CONFIG.garments[kind].views[view];
}

export function getSleevePrintArea(
  kind: GarmentKind,
  sleeveSide: "left" | "right" = "left"
): NormalizedRect | null {
  const sp = getGarmentConfig(kind).sleevePrints;
  if (!sp.enabled) return null;
  return sleeveSide === "right" ? sp.rightPrintArea : sp.leftPrintArea;
}

/**
 * Converts the 1:1 mockup image's normalized printArea (0-1) into container
 * percentages (RectPct) when the 1:1 mockup is fitted inside a container of
 * `containerAspect = width / height` using `object-contain` semantics.
 */
export function printAreaToContainerPct(
  kind: GarmentKind,
  side: PrintSide,
  containerAspect: number,
  sleeveSide: "left" | "right" = "left"
) {
  const pa =
    side === "side"
      ? getSleevePrintArea(kind, sleeveSide)
      : getMockupViewConfig(kind, side).printArea;
  if (!pa) return { left: 30, top: 25, width: 40, height: 50 };

  const imgAspect = MOCKUPS_CONFIG.imageSize.width / MOCKUPS_CONFIG.imageSize.height; // 1.0
  let drawW = 1;
  let drawH = 1;
  let offsetX = 0;
  let offsetY = 0;

  if (containerAspect > imgAspect) {
    drawW = imgAspect / containerAspect;
    offsetX = (1 - drawW) / 2;
  } else if (containerAspect < imgAspect) {
    drawH = containerAspect / imgAspect;
    offsetY = (1 - drawH) / 2;
  }

  return {
    left: (offsetX + pa.x * drawW) * 100,
    top: (offsetY + pa.y * drawH) * 100,
    width: pa.w * drawW * 100,
    height: pa.h * drawH * 100,
  };
}

/** Returns the real-world pixel-per-cm scale inside the 2048x2048 mockup photo. */
export function mockupPixelsPerCm(kind: GarmentKind, side: PrintSide): number {
  const viewCfg = getMockupViewConfig(kind, side);
  if (!viewCfg.printArea || !viewCfg.printSizeCm) return 18;
  return (viewCfg.printArea.w * MOCKUPS_CONFIG.imageSize.width) / viewCfg.printSizeCm.widthCm;
}

/** Checks if a colour hex/name should bypass tinting and render a real photo directly. */
export function resolveRealPhotoUrl(
  kind: GarmentKind,
  view: MockupView,
  colorHex?: string,
  colorName?: string
): string | null {
  const viewCfg = getMockupViewConfig(kind, view);
  const name = (colorName || "").toLowerCase().trim();
  const hex = (colorHex || "").toLowerCase().trim();

  if (name && viewCfg.realPhotos[name]) {
    return viewCfg.realPhotos[name];
  }
  if (["#ffffff", "#f8f9fa", "#fafafa", "#fcfcfc", "#f7f7f5"].includes(hex) && viewCfg.realPhotos.white) {
    return viewCfg.realPhotos.white;
  }
  return null;
}

export function getGarmentCutoutThumbnail(slugOrKind: string): string {
  return getGarmentConfig(slugOrKind).thumbnail;
}
