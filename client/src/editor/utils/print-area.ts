import { StaticCanvas, util } from "fabric";
import type { FabricObject } from "fabric";
import type { PrintSurface, PrintZoneBounds, StudioDpiWarning, StudioTemplatePreset } from "../types/studio.types";

export const CANVAS_STAGE_WIDTH = 600;
export const CANVAS_STAGE_HEIGHT = 720;

export const PRINT_ZONES: Record<PrintSurface, PrintZoneBounds> = {
  front: {
    surface: "front",
    label: "Front Chest",
    widthCm: 28,
    heightCm: 36,
    rect: { left: 192, top: 175, width: 216, height: 278 },
    surchargeInr: 0,
  },
  back: {
    surface: "back",
    label: "Back Statement",
    widthCm: 30,
    heightCm: 40,
    rect: { left: 185, top: 162, width: 230, height: 306 },
    surchargeInr: 250,
  },
  left_sleeve: {
    surface: "left_sleeve",
    label: "Left Sleeve",
    widthCm: 9,
    heightCm: 12,
    rect: { left: 232, top: 240, width: 136, height: 180 },
    surchargeInr: 150,
  },
  right_sleeve: {
    surface: "right_sleeve",
    label: "Right Sleeve",
    widthCm: 9,
    heightCm: 12,
    rect: { left: 232, top: 240, width: 136, height: 180 },
    surchargeInr: 150,
  },
};

export const STUDIO_FONTS = [
  "Inter",
  "Impact",
  "Arial Black",
  "Courier New",
  "Georgia",
  "Trebuchet MS",
  "Verdana",
] as const;

export const STUDIO_TEMPLATES: StudioTemplatePreset[] = [
  {
    id: "d19-boxy-drop",
    name: "District19 Boxy Seal",
    tag: "DROP 01",
    surface: "front",
    text: "DISTRICT19\nWEAR YOUR IDENTITY",
    fill: "#FBBF24",
    fontFamily: "Impact",
  },
  {
    id: "d19-heavy-type",
    name: "260 GSM Spec Stamp",
    tag: "MINIMAL",
    surface: "front",
    text: "HEAVYWEIGHT 260 GSM\nCHENNAI // EST. 19",
    fill: "#F5F5F5",
    fontFamily: "Courier New",
  },
  {
    id: "d19-back-manifesto",
    name: "Full Back Poster",
    tag: "BACK HIT",
    surface: "back",
    text: "DISTRICT19\nIN-HOUSE STUDIO\n019 / PRODUCTION",
    fill: "#FFFFFF",
    fontFamily: "Arial Black",
  },
  {
    id: "d19-sleeve-tag",
    name: "Sleeve Hit Mark",
    tag: "SLEEVE",
    surface: "left_sleeve",
    text: "D19 // 019",
    fill: "#FBBF24",
    fontFamily: "Courier New",
  },
];

export const STUDIO_GRAPHICS: Array<{ id: string; name: string; svg: string }> = [
  {
    id: "crest-badge",
    name: "District Crest",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><circle cx="120" cy="120" r="106" fill="none" stroke="#FBBF24" stroke-width="10"/><text x="120" y="138" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="78" fill="#FBBF24">19</text></svg>`,
  },
  {
    id: "star-burst",
    name: "Industrial Star",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><polygon points="120,12 146,94 228,120 146,146 120,228 94,146 12,120 94,94" fill="#F5F5F5"/></svg>`,
  },
  {
    id: "barcode-block",
    name: "Studio Spec Bar",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 100"><rect x="10" y="10" width="8" height="80" fill="#F5F5F5"/><rect x="26" y="10" width="18" height="80" fill="#F5F5F5"/><rect x="54" y="10" width="6" height="80" fill="#FBBF24"/><rect x="70" y="10" width="24" height="80" fill="#F5F5F5"/><rect x="104" y="10" width="10" height="80" fill="#F5F5F5"/><rect x="124" y="10" width="28" height="80" fill="#FBBF24"/><rect x="162" y="10" width="10" height="80" fill="#F5F5F5"/><rect x="182" y="10" width="18" height="80" fill="#F5F5F5"/><rect x="210" y="10" width="8" height="80" fill="#F5F5F5"/><rect x="228" y="10" width="20" height="80" fill="#F5F5F5"/></svg>`,
  },
  {
    id: "crosshair-box",
    name: "Alignment Target",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="24" y="24" width="152" height="152" fill="none" stroke="#FBBF24" stroke-width="6"/><line x1="100" y1="0" x2="100" y2="200" stroke="#FBBF24" stroke-width="4"/><line x1="0" y1="100" x2="200" y2="100" stroke="#FBBF24" stroke-width="4"/></svg>`,
  },
];

export function resolveGarmentMockupUrl(colorName: string, surface: PrintSurface): string {
  const c = colorName.toLowerCase();
  if (surface === "back") {
    return "/assets/garments/ghost-tee-white-back.png";
  }
  if (surface === "left_sleeve" || surface === "right_sleeve") {
    return "/assets/garments/ghost-tee-white-left.png";
  }
  if (c.includes("white") || c.includes("cream") || c.includes("bone")) {
    return "/assets/garments/tee-white.png";
  }
  if (c.includes("green") || c.includes("olive")) {
    return "/assets/garments/tee-green.png";
  }
  if (c.includes("navy")) {
    return "/assets/garments/tee-navy.png";
  }
  if (c.includes("maroon")) {
    return "/assets/garments/tee-maroon.png";
  }
  if (c.includes("brown")) {
    return "/assets/garments/tee-brown.png";
  }
  return "/assets/garments/tee-black.png";
}

/**
 * Keeps printable objects inside the active printable region when permitted boundaries apply.
 */
export function clampObjectToPrintArea(obj: FabricObject, zone: PrintZoneBounds): void {
  obj.setCoords();
  const rect = zone.rect;
  const bound = obj.getBoundingRect();

  // If object is wider/taller than print area, scale down proportionally first
  if (bound.width > rect.width || bound.height > rect.height) {
    const ratio = Math.min(rect.width / bound.width, rect.height / bound.height);
    obj.set({
      scaleX: (obj.scaleX ?? 1) * ratio,
      scaleY: (obj.scaleY ?? 1) * ratio,
    });
    obj.setCoords();
  }

  const nextBound = obj.getBoundingRect();
  let dx = 0;
  let dy = 0;

  if (nextBound.left < rect.left) {
    dx = rect.left - nextBound.left;
  } else if (nextBound.left + nextBound.width > rect.left + rect.width) {
    dx = rect.left + rect.width - (nextBound.left + nextBound.width);
  }

  if (nextBound.top < rect.top) {
    dy = rect.top - nextBound.top;
  } else if (nextBound.top + nextBound.height > rect.top + rect.height) {
    dy = rect.top + rect.height - (nextBound.top + nextBound.height);
  }

  if (dx !== 0 || dy !== 0) {
    obj.set({
      left: (obj.left ?? 0) + dx,
      top: (obj.top ?? 0) + dy,
    });
    obj.setCoords();
  }
}

/**
 * Computes physical DPI of an image placed inside the canonical print area.
 */
export function computeImageDpiWarning(params: {
  objectId: string;
  surface: PrintSurface;
  naturalWidth: number;
  naturalHeight: number;
  renderedCanvasWidth: number;
  renderedCanvasHeight: number;
  zone: PrintZoneBounds;
}): StudioDpiWarning | null {
  const { objectId, surface, naturalWidth, naturalHeight, renderedCanvasWidth, renderedCanvasHeight, zone } =
    params;
  if (!naturalWidth || !naturalHeight || !renderedCanvasWidth || !renderedCanvasHeight) {
    return null;
  }

  const physicalWidthCm = (renderedCanvasWidth / zone.rect.width) * zone.widthCm;
  const physicalHeightCm = (renderedCanvasHeight / zone.rect.height) * zone.heightCm;
  const widthIn = physicalWidthCm / 2.54;
  const heightIn = physicalHeightCm / 2.54;

  const dpiX = naturalWidth / Math.max(widthIn, 0.25);
  const dpiY = naturalHeight / Math.max(heightIn, 0.25);
  const effectiveDpi = Math.round(Math.min(dpiX, dpiY));

  if (effectiveDpi >= 200) {
    return null;
  }

  const severity = effectiveDpi < 120 ? "critical" : "warning";
  return {
    objectId,
    surface,
    effectiveDpi,
    recommendedDpi: 300,
    severity,
    message:
      severity === "critical"
        ? `Very low resolution (${effectiveDpi} DPI). Print may look blurry; upload higher-res PNG/SVG or scale smaller.`
        : `Moderate resolution (${effectiveDpi} DPI). 200–300 DPI recommended for sharp DTG print.`,
  };
}

/**
 * Strips heavy data-URL image payloads from serialized snapshots before pushing onto history stacks.
 */
export function stripHeavySrcFromSnapshot(
  canvasJson: Record<string, unknown>,
  assetMap: Map<string, string>
): Record<string, unknown> {
  const objects = Array.isArray(canvasJson.objects) ? canvasJson.objects : [];
  const compactObjects = objects.map((raw) => {
    const obj = { ...(raw as Record<string, unknown>) };
    if (obj.type === "Image" || obj.type === "image") {
      const src = typeof obj.src === "string" ? obj.src : "";
      if (src.startsWith("data:") || src.length > 256) {
        const assetKey = typeof obj.d19AssetId === "string" ? obj.d19AssetId : `asset-${assetMap.size + 1}`;
        assetMap.set(assetKey, src);
        obj.d19AssetId = assetKey;
        obj.src = `__ref:${assetKey}`;
      }
    }
    return obj;
  });

  return {
    ...canvasJson,
    objects: compactObjects,
  };
}

export function hydrateSnapshotSrc(
  canvasJson: Record<string, unknown>,
  assetMap: Map<string, string>
): Record<string, unknown> {
  const objects = Array.isArray(canvasJson.objects) ? canvasJson.objects : [];
  const restored = objects.map((raw) => {
    const obj = { ...(raw as Record<string, unknown>) };
    if (typeof obj.src === "string" && obj.src.startsWith("__ref:")) {
      const key = obj.src.slice("__ref:".length);
      const original = assetMap.get(key);
      if (original) {
        obj.src = original;
      }
    }
    return obj;
  });
  return {
    ...canvasJson,
    objects: restored,
  };
}

/**
 * Renders an isolated high-resolution transparent print PNG strictly covering the printable region,
 * completely excluding garment mockups and UI guides.
 */
export async function exportSurfacePrintPng(
  surfaceJson: Record<string, unknown>,
  zone: PrintZoneBounds,
  targetPixelWidth = 1200
): Promise<string | null> {
  const objects = Array.isArray(surfaceJson.objects) ? surfaceJson.objects : [];
  if (objects.length === 0) return null;

  const multiplier = Math.max(1, targetPixelWidth / zone.rect.width);
  const offscreen = new StaticCanvas(undefined, {
    width: zone.rect.width,
    height: zone.rect.height,
    backgroundColor: "transparent",
  });

  try {
    const enlivened = await util.enlivenObjects<FabricObject>(objects as Record<string, unknown>[]);
    for (const obj of enlivened) {
      if (obj.visible === false) continue;
      obj.set({
        left: (obj.left ?? 0) - zone.rect.left,
        top: (obj.top ?? 0) - zone.rect.top,
      });
      obj.setCoords();
      offscreen.add(obj);
    }
    offscreen.renderAll();

    return offscreen.toDataURL({
      format: "png",
      multiplier,
      enableRetinaScaling: false,
    });
  } finally {
    offscreen.dispose();
  }
}
