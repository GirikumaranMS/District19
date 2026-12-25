/**
 * Pure helpers for the 360° garment viewer & surface zone projection (no DOM access),
 * enabling unit testing of discrete frame selection, side selection, and 3D-to-2D math.
 */
import type { PlacementZoneSpec } from "@/lib/customizer/mockups";

export interface FrameSet {
  /** Square frame size in px; also the folder name under /images/tee-360/. */
  size: number;
  /** Frames in a full turn; frame N (1-based) shows (N - 1) * 360 / count degrees. */
  count: number;
}

export interface Tee360Manifest {
  version: string;
  sets: { desktop: FrameSet; mobile: FrameSet };
}

export const TEE360_BASE = "/images/tee-360";

export const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v);

export function frameUrl(set: FrameSet, index: number, version: string): string {
  const n = (((index % set.count) + set.count) % set.count) + 1;
  return `${TEE360_BASE}/${set.size}/frame-${String(n).padStart(4, "0")}.webp?v=${version}`;
}

/** Scroll progress through a pinned section: 0 when top meets viewport top, 1 at bottom. */
export function sectionProgress(rectTop: number, sectionHeight: number, viewportHeight: number): number {
  const scrollable = sectionHeight - viewportHeight;
  if (scrollable <= 0) return 0;
  return clamp01(-rectTop / scrollable);
}

/** Normalise any angle to [0, 360). */
export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Fractional frame position in [0, count) for an angle in degrees. */
export function angleToFrame(deg: number, count: number): number {
  const f = (normalizeDeg(deg) / 360) * count;
  return f >= count ? 0 : f;
}

/** Snaps an angle strictly to the single nearest frame index (zero blending / ghosting). */
export function nearestFrameIndex(deg: number, count: number): number {
  return Math.round(angleToFrame(deg, count)) % count;
}

/**
 * Legacy helper preserved for compatibility tests; viewer components must always draw
 * one discrete frame using `nearestFrameIndex` (never crossfading neighbouring frames).
 */
export function frameBlend(frame: number, count: number): { a: number; b: number; t: number } {
  const a = Math.floor(frame) % count;
  return { a, b: (a + 1) % count, t: frame - Math.floor(frame) };
}

/**
 * Coarse-to-fine load order: cardinal quarters (0°, 90°, 180°, 270°) and octants (45° steps)
 * load first so Front/Side/Back tabs and key angles appear immediately, followed by every 8th,
 * 4th, 2nd and 1st frame. Each index appears once.
 */
export function loadOrder(count: number): number[] {
  const seen = new Set<number>();
  const order: number[] = [];
  const push = (i: number) => {
    const idx = ((Math.round(i) % count) + count) % count;
    if (!seen.has(idx)) {
      seen.add(idx);
      order.push(idx);
    }
  };

  push(0);
  for (const frac of [0.25, 0.5, 0.75, 0.125, 0.375, 0.625, 0.875]) {
    push(count * frac);
  }
  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < count; i += Math.max(1, step)) {
      push(i);
    }
  }
  return order;
}

/** Nearest index (searching outward, wrapping) for which isReady returns true, or -1. */
export function nearestReady(index: number, count: number, isReady: (i: number) => boolean): number {
  const i0 = ((index % count) + count) % count;
  if (isReady(i0)) return i0;
  for (let d = 1; d <= count / 2; d++) {
    const r = (i0 + d) % count;
    if (isReady(r)) return r;
    const l = (i0 - d + count) % count;
    if (isReady(l)) return l;
  }
  return -1;
}

export type TeeViewFace = "front" | "side" | "back";

export const VIEW_TARGET_DEG: Record<TeeViewFace, number> = {
  front: 0,
  side: 90,
  back: 180,
};

/** Smallest angular separation in degrees (0..180) between two angles on the circle. */
export function angularDistance(aDeg: number, bDeg: number): number {
  const diff = Math.abs(normalizeDeg(aDeg) - normalizeDeg(bDeg));
  return diff > 180 ? 360 - diff : diff;
}

/** Shortest signed angular delta (-180, 180] from current angle to target angle. */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  const diff = normalizeDeg(toDeg) - normalizeDeg(fromDeg);
  if (diff > 180) return diff - 360;
  if (diff <= -180) return diff + 360;
  return diff;
}

/**
 * Picks the target angle when activating a semantic view tab.
 * "side" snaps to whichever sleeve face (90° or 270°) is closest to `fromDeg`.
 */
export function pickViewTargetAngle(face: TeeViewFace, fromDeg: number): number {
  if (face !== "side") return VIEW_TARGET_DEG[face];
  const d90 = angularDistance(fromDeg, 90);
  const d270 = angularDistance(fromDeg, 270);
  return d90 <= d270 ? 90 : 270;
}

/** Picks the nearest semantic view tab ("front" = 0°, "side" = 90° or 270°, "back" = 180°). */
export function nearestViewFace(deg: number): TeeViewFace {
  const dFront = angularDistance(deg, VIEW_TARGET_DEG.front);
  const dSide = Math.min(angularDistance(deg, 90), angularDistance(deg, 270));
  const dBack = angularDistance(deg, VIEW_TARGET_DEG.back);

  if (dFront <= dSide && dFront <= dBack) return "front";
  if (dSide < dFront && dSide <= dBack) return "side";
  return "back";
}

/**
 * Overlay opacity (0..1) for placement zones belonging to `face`:
 * visible when facing within ±toleranceDeg of 0° (front), 90°/270° (side), or 180° (back).
 */
export function zoneOverlayOpacity(deg: number, face: TeeViewFace, toleranceDeg = 20): number {
  const dist =
    face === "side"
      ? Math.min(angularDistance(deg, 90), angularDistance(deg, 270))
      : angularDistance(deg, VIEW_TARGET_DEG[face]);
  if (dist >= toleranceDeg) return 0;
  const fullWindow = Math.max(0, toleranceDeg * 0.6);
  if (dist <= fullWindow) return 1;
  return clamp01((toleranceDeg - dist) / (toleranceDeg - fullWindow));
}

export interface ProjectedZoneResult {
  zone: PlacementZoneSpec;
  dotCamera: number;
  opacity: number;
  visible: boolean;
  anchor: { x: number; y: number };
  corners: Array<{ x: number; y: number }>;
  labelPos: { x: number; y: number };
}

/**
 * Projects a garment placement zone's 3D anchor & surface normal into 2D normalized
 * stage coordinates [0..1] for any turntable angle `deg` (0°..360°), hiding back-facing
 * zones where `normal · camera <= 0.35`, clamping labels inside a safe margin, and
 * pushing colliding labels apart cleanly.
 */
export function projectZonesForAngle(
  zones: PlacementZoneSpec[],
  deg: number,
  stagePx = 420
): ProjectedZoneResult[] {
  const rad = (normalizeDeg(deg) * Math.PI) / 180;
  const sinT = Math.sin(rad);
  const cosT = Math.cos(rad);
  const safeMarginX = Math.min(0.22, Math.max(0.06, (12 + 54) / Math.max(200, stagePx)));
  const safeMarginY = Math.min(0.14, Math.max(0.04, (12 + 16) / Math.max(200, stagePx)));

  const projected: ProjectedZoneResult[] = [];

  for (const zone of zones) {
    const s = zone.surface3d;
    // Choose closer symmetric sleeve side (90° vs 270°) if zone sits symmetrically on sleeves
    let lx = s.localX;
    let nx = s.normalX;
    const nz = s.normalZ;
    let lz = s.radiusZ;
    let biasX = s.labelBiasX;

    if (s.symmetricSide) {
      const dotLeft = -Math.abs(nx) * sinT + nz * cosT;
      const dotRight = Math.abs(nx) * sinT + nz * cosT;
      const pickRight = dotRight > dotLeft;
      lx = pickRight ? Math.abs(s.localX) : -Math.abs(s.localX);
      nx = pickRight ? Math.abs(s.normalX) : -Math.abs(s.normalX);
      biasX = pickRight ? -Math.abs(s.labelBiasX) : Math.abs(s.labelBiasX);
    }

    // Camera view vector = +Z in rotated garment space; point normal dot camera:
    const dotCamera = nx * sinT + nz * cosT;
    if (dotCamera <= 0.35) continue;

    // Fade in smoothly across [0.35, 0.52] so resting angles (>= ~58°) sit at full opacity 1.0
    const opacity = clamp01((dotCamera - 0.35) / 0.17);

    // Project surface anchor center to normalized [0..1] square stage
    const ax = 0.5 + lx * cosT + lz * sinT;
    const ay = s.centerY;

    // Tangent axis across width of box projected onto X, plus perspective foreshortening along depth
    const tx = nz * cosT - nx * sinT;
    const halfWProj = (s.boxW / 2) * tx;
    const halfH = s.boxH / 2;

    // Slightly bow left/right edges toward silhouette center at oblique angles
    const depthSkewY = (s.boxW / 2) * nx * sinT * 0.04;

    const corners = [
      { x: ax - halfWProj, y: ay - halfH - depthSkewY },
      { x: ax + halfWProj, y: ay - halfH + depthSkewY },
      { x: ax + halfWProj, y: ay + halfH + depthSkewY },
      { x: ax - halfWProj, y: ay + halfH - depthSkewY },
    ];

    const rawLx = Math.min(1 - safeMarginX, Math.max(safeMarginX, ax + biasX));
    const rawLy = Math.min(1 - safeMarginY, Math.max(safeMarginY, ay + s.labelBiasY));

    projected.push({
      zone,
      dotCamera,
      opacity,
      visible: opacity > 0.05,
      anchor: { x: ax, y: ay },
      corners,
      labelPos: { x: rawLx, y: rawLy },
    });
  }

  // Resolve vertical collisions between visible labels on the same horizontal hemisphere
  const minSepY = Math.max(0.085, 38 / Math.max(240, stagePx));
  const minSepX = 0.28;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < projected.length; i++) {
      for (let j = i + 1; j < projected.length; j++) {
        const a = projected[i];
        const b = projected[j];
        if (Math.abs(a.labelPos.x - b.labelPos.x) < minSepX) {
          const dy = b.labelPos.y - a.labelPos.y;
          if (Math.abs(dy) < minSepY) {
            const push = (minSepY - Math.abs(dy)) / 2;
            if (dy >= 0) {
              a.labelPos.y = Math.max(safeMarginY, a.labelPos.y - push);
              b.labelPos.y = Math.min(1 - safeMarginY, b.labelPos.y + push);
            } else {
              a.labelPos.y = Math.min(1 - safeMarginY, a.labelPos.y + push);
              b.labelPos.y = Math.max(safeMarginY, b.labelPos.y - push);
            }
          }
        }
      }
    }
  }

  return projected;
}

export type LiveViewProfileLabel =
  | "FRONT PROFILE"
  | "RIGHT SIDE"
  | "BACK PROFILE"
  | "LEFT SIDE";

/**
 * Live camera angle classification from normalized turntable degree [0, 360):
 *  - [315, 45)  -> FRONT PROFILE
 *  - [45, 135)  -> RIGHT SIDE
 *  - [135, 225) -> BACK PROFILE
 *  - [225, 315) -> LEFT SIDE
 */
export function getLiveViewLabel(deg: number): LiveViewProfileLabel {
  const norm = normalizeDeg(deg);
  if (norm >= 45 && norm < 135) return "RIGHT SIDE";
  if (norm >= 135 && norm < 225) return "BACK PROFILE";
  if (norm >= 225 && norm < 315) return "LEFT SIDE";
  return "FRONT PROFILE";
}

/**
 * Progressive turntable frame load order prioritizing 0, 45, 22, 67 (for 90 frames:
 * Front, Back, Right Side, Left Side), then octants, then filling remaining frames evenly.
 */
export function turntableLoadOrder(count: number): number[] {
  if (count <= 0) return [];
  const seen = new Set<number>();
  const order: number[] = [];
  const push = (i: number) => {
    const idx = ((Math.round(i) % count) + count) % count;
    if (!seen.has(idx)) {
      seen.add(idx);
      order.push(idx);
    }
  };

  for (const frac of [0, 0.5, 0.25, 0.75, 0.125, 0.375, 0.625, 0.875]) {
    push(Math.floor(count * frac));
  }
  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < count; i += Math.max(1, step)) {
      push(i);
    }
  }
  return order;
}

export interface Manifest360ColorEntry {
  id: string;
  label: string;
  swatchHex: string;
  mode: "views" | "sequence";
  sizes: { desktop: number; mobile: number };
  frameCount: number;
  views?: {
    desktop: Record<"front" | "side" | "back", string>;
    mobile: Record<"front" | "side" | "back", string>;
  };
  desktopPattern?: string;
  mobilePattern?: string;
  placeholderDataUrl?: string;
}

export interface Manifest360Root {
  version: string;
  garment: string;
  defaultColor: string;
  colors: Manifest360ColorEntry[];
}

export function sequencePatternUrl(
  pattern: string,
  index: number,
  count: number,
  version: string
): string {
  const n = (((index % count) + count) % count) + 1;
  const padded = String(n).padStart(4, "0");
  return `${pattern.replace("{frame}", padded)}?v=${encodeURIComponent(version)}`;
}

