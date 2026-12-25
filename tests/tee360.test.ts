import { describe, expect, it } from "vitest";
import {
  angleToFrame,
  angularDistance,
  frameBlend,
  frameUrl,
  getLiveViewLabel,
  loadOrder,
  nearestFrameIndex,
  nearestReady,
  nearestViewFace,
  normalizeDeg,
  pickViewTargetAngle,
  projectZonesForAngle,
  sectionProgress,
  shortestAngleDelta,
  turntableLoadOrder,
  zoneOverlayOpacity,
} from "@/components/home/tee360/frames";
import { FrameBitmapLru } from "@/components/home/tee360/frame-lru";
import { DEFAULT_RIPPLE_CONFIG, isPointInsideGarmentBBox } from "@/components/home/RippleStage";
import manifest from "@/public/images/tee-360/manifest.json";
import assets360Manifest from "@/public/assets/360/manifest.json";
import { PRINT_ZONES, FIT_DETAIL_CALLOUTS, buildZoneStudioUrl } from "@/config/print-zones";
import { PRINT_REGIONS } from "@/lib/customizer/config";
import { MOCKUPS_CONFIG } from "@/lib/customizer/mockups";
import {
  PRINT_STORY_BEATS,
  STORY_SCROLL_HINT_TEXT,
  STORY_SKIP_LINK_TEXT,
  formatStoryCanvasAriaLabel,
  getActiveStoryBeat,
  getStoryBeatsForFit,
  pickLightestColourId,
  storyProgressToFrame,
  storyProgressiveLoadOrder,
} from "@/config/print-story";
import framesManifest from "@/public/assets/360/frames/frames.json";
import {
  computeStabilizationTransforms,
  summarizeStabilizationDrift,
  validateSeamlessLoop,
} from "@/scripts/build-360-frames.mjs";

describe("360 tee frame helpers", () => {
  it("maps section scroll to 0..1 progress", () => {
    expect(sectionProgress(100, 4000, 800)).toBe(0);
    expect(sectionProgress(0, 4000, 800)).toBe(0);
    expect(sectionProgress(-1600, 4000, 800)).toBeCloseTo(0.5);
    expect(sectionProgress(-3200, 4000, 800)).toBe(1);
    expect(sectionProgress(-9000, 4000, 800)).toBe(1);
    expect(sectionProgress(-10, 700, 800)).toBe(0);
  });

  it("maps angles to fractional frames and wraps", () => {
    expect(angleToFrame(0, 144)).toBe(0);
    expect(angleToFrame(2.5, 144)).toBeCloseTo(1);
    expect(angleToFrame(180, 144)).toBeCloseTo(72);
    expect(angleToFrame(360, 144)).toBe(0);
    expect(angleToFrame(-2.5, 144)).toBeCloseTo(143);
    expect(normalizeDeg(-90)).toBe(270);
    expect(normalizeDeg(725)).toBe(5);
  });

  it("cross-fades between neighbouring frames, wrapping at the end", () => {
    expect(frameBlend(10.25, 144)).toEqual({ a: 10, b: 11, t: 0.25 });
    const end = frameBlend(143.5, 144);
    expect(end.a).toBe(143);
    expect(end.b).toBe(0);
    expect(end.t).toBeCloseTo(0.5);
  });

  it("loads coarse to fine with every frame exactly once", () => {
    for (const count of [72, 144, 100]) {
      const order = loadOrder(count);
      expect(order.length).toBe(count);
      expect(new Set(order).size).toBe(count);
      expect(order[0]).toBe(0);
      expect(order.slice(0, 4)).toEqual([
        0,
        Math.round(count * 0.25),
        Math.round(count * 0.5),
        Math.round(count * 0.75),
      ]);
    }
  });

  it("falls back to the nearest loaded frame", () => {
    const loaded = new Set([0, 8, 140]);
    const ready = (i: number) => loaded.has(i);
    expect(nearestReady(8, 144, ready)).toBe(8);
    expect(nearestReady(6, 144, ready)).toBe(8);
    expect(nearestReady(2, 144, ready)).toBe(0);
    expect(nearestReady(143, 144, ready)).toBe(0);
    expect(nearestReady(5, 144, () => false)).toBe(-1);
  });

  it("builds cache-busted frame URLs from the manifest", () => {
    const set = { size: 1080, count: 144 };
    expect(frameUrl(set, 0, "abc")).toBe("/images/tee-360/1080/frame-0001.webp?v=abc");
    expect(frameUrl(set, 143, "abc")).toBe("/images/tee-360/1080/frame-0144.webp?v=abc");
    expect(frameUrl(set, 144, "abc")).toBe("/images/tee-360/1080/frame-0001.webp?v=abc");
    expect(manifest.sets.desktop.count % manifest.sets.mobile.count).toBe(0);
  });
});

describe("Know Your Print view & overlay synchronization", () => {
  it("computes shortest angular path and view face classification", () => {
    expect(angularDistance(350, 10)).toBe(20);
    expect(shortestAngleDelta(270, 0)).toBe(90);
    expect(shortestAngleDelta(20, 350)).toBe(-30);
    expect(nearestViewFace(0)).toBe("front");
    expect(nearestViewFace(345)).toBe("front");
    expect(nearestViewFace(85)).toBe("side");
    expect(nearestViewFace(175)).toBe("back");
  });

  it("keeps zone overlays visible within ±20° and fades them out while rotating", () => {
    expect(zoneOverlayOpacity(0, "front")).toBe(1);
    expect(zoneOverlayOpacity(350, "front")).toBe(1);
    expect(zoneOverlayOpacity(16, "front")).toBeCloseTo(0.5);
    expect(zoneOverlayOpacity(25, "front")).toBe(0);
    expect(zoneOverlayOpacity(90, "side")).toBe(1);
    expect(zoneOverlayOpacity(111, "side")).toBe(0);
    expect(zoneOverlayOpacity(180, "back")).toBe(1);
  });

  it("has unique zone names without duplicate Center Chest labels or A3 Max typo", () => {
    const names = MOCKUPS_CONFIG.placementZones.map((z) => z.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const z of MOCKUPS_CONFIG.placementZones) {
      expect(z.dimensions).not.toMatch(/A3 Max/i);
    }
  });

  it("snaps cleanly to nearest single discrete frame with zero blending ambiguity", () => {
    expect(nearestFrameIndex(0, 144)).toBe(0);
    expect(nearestFrameIndex(109, 144)).toBe(44);
    expect(nearestFrameIndex(213, 144)).toBe(85);
    expect(nearestFrameIndex(359, 144)).toBe(0);
  });

  it("picks nearer of 90 or 270 for Side tab and projects zones safely inside bounds across 8 angles", () => {
    expect(pickViewTargetAngle("side", 40)).toBe(90);
    expect(pickViewTargetAngle("side", 230)).toBe(270);
    expect(nearestViewFace(268)).toBe("side");

    for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const projected = projectZonesForAngle(MOCKUPS_CONFIG.placementZones, angle, 390);
      expect(projected.length).toBeGreaterThan(0);
      for (const p of projected) {
        expect(p.dotCamera).toBeGreaterThan(0.35);
        expect(p.labelPos.x).toBeGreaterThan(0.05);
        expect(p.labelPos.x).toBeLessThan(0.95);
        expect(p.labelPos.y).toBeGreaterThan(0.03);
        expect(p.labelPos.y).toBeLessThan(0.97);
      }
    }
  });
});

describe("Unified Print Zones & Keyframed 360 Helpers", () => {
  it("defines 6 single-source-of-truth zones whose studioDefaults fit within tee PRINT_REGIONS", () => {
    expect(PRINT_ZONES).toHaveLength(6);
    expect(FIT_DETAIL_CALLOUTS).toHaveLength(4);
    for (const z of PRINT_ZONES) {
      const region = PRINT_REGIONS.tee[z.studioDefaults.side];
      expect(z.studioDefaults.widthCm).toBeLessThanOrEqual(region.widthCm + 1e-6);
      expect(z.studioDefaults.heightCm).toBeLessThanOrEqual(region.heightCm + 1e-6);
      expect(buildZoneStudioUrl(z, "black")).toBe(
        `/customize?zone=${z.id}&garment=oversized-tee&colour=black`
      );
    }
  });

  it("resolves live camera view labels across 360 degrees", () => {
    expect(getLiveViewLabel(0)).toBe("FRONT PROFILE");
    expect(getLiveViewLabel(350)).toBe("FRONT PROFILE");
    expect(getLiveViewLabel(90)).toBe("RIGHT SIDE");
    expect(getLiveViewLabel(180)).toBe("BACK PROFILE");
    expect(getLiveViewLabel(270)).toBe("LEFT SIDE");
  });

  it("uses progressive turntable load order [0, 45, 22, 67, ...] covering every frame once", () => {
    const order = turntableLoadOrder(90);
    expect(order.slice(0, 4)).toEqual([0, 45, 22, 67]);
    expect(order.length).toBe(90);
    expect(new Set(order).size).toBe(90);
  });

  it("evicts oldest decoded frames beyond LRU cap of 10 and calls dispose()", () => {
    const lru = new FrameBitmapLru(10);
    const disposedIds: number[] = [];
    for (let i = 0; i < 14; i++) {
      lru.set(i, {
        bitmap: {} as ImageBitmap,
        dispose: () => disposedIds.push(i),
      });
    }
    expect(lru.size).toBe(10);
    expect(disposedIds).toEqual([0, 1, 2, 3]);
    expect(lru.nearest(13, 144)?.index).toBe(13);
    expect(lru.nearest(5, 144)?.index).toBe(5);
  });

  it("hides fit-fabric beat when active set fit is regular and checks garmentBBox bounds", () => {
    expect(getStoryBeatsForFit("regular").some((b) => b.id === "fit-fabric")).toBe(false);
    expect(getStoryBeatsForFit("oversized").some((b) => b.id === "fit-fabric")).toBe(true);
    expect(framesManifest.colours[0].fit).toBe("regular");
    expect(framesManifest.colours[0].garmentBBox).toBeDefined();
    const bbox = framesManifest.colours[0].garmentBBox!;
    expect(isPointInsideGarmentBBox(0.5, 0.5, bbox)).toBe(true);
    expect(isPointInsideGarmentBBox(0.05, 0.5, bbox)).toBe(false);
    expect(DEFAULT_RIPPLE_CONFIG.simSize).toBe(256);
    expect(DEFAULT_RIPPLE_CONFIG.strength).toBeGreaterThan(0);
  });

  it("serves both black and off-white blank boxy colors in /public/assets/360/manifest.json", () => {
    expect(assets360Manifest.colors.map((c) => c.id)).toEqual(["black", "off-white"]);
    for (const c of assets360Manifest.colors) {
      expect(c.placeholderDataUrl).toMatch(/^data:image\/webp;base64,/);
    }
  });

  it("fails loudly in build-360-frames when first and last frame loop diff exceeds threshold", () => {
    expect(() => validateSeamlessLoop(2.1, 12, "black")).not.toThrow();
    expect(() => validateSeamlessLoop(24.5, 12, "black")).toThrow(/Seamless loop check FAILED/i);
  });

  it("maps scroll story beats, wraps p=1 back to frame 0, picks lightest colour, and prioritizes 10th-frame loading", () => {
    expect(PRINT_STORY_BEATS).toHaveLength(7);
    expect(STORY_SKIP_LINK_TEXT).toBe("Skip the rotating tee");
    expect(STORY_SCROLL_HINT_TEXT).toBe("Move down the page to rotate");
    expect(formatStoryCanvasAriaLabel(45)).toBe(
      "Oversized t-shirt turning through a full rotation, now at 45 degrees"
    );

    expect(getActiveStoryBeat(0)).toMatchObject({ id: "intro", chipLabel: "OVERVIEW", title: "KNOW YOUR PRINT PLACEMENT" });
    expect(getActiveStoryBeat(20)).toMatchObject({ id: "front-chest", chipLabel: "FRONT", title: "Chest zones" });
    expect(getActiveStoryBeat(90)).toMatchObject({ id: "outer-sleeve", chipLabel: "SLEEVE", title: "Sleeve zone" });
    expect(getActiveStoryBeat(170)).toMatchObject({ id: "full-back", chipLabel: "BACK", title: "Back zones" });
    expect(getActiveStoryBeat(250)).toMatchObject({ id: "fit-fabric", chipLabel: "FIT & FABRIC", title: "Fit and fabric" });
    expect(getActiveStoryBeat(310)).toMatchObject({ id: "print-methods", chipLabel: "METHODS", title: "Print methods" });
    expect(getActiveStoryBeat(360)).toMatchObject({ id: "cta", chipLabel: "STUDIO", title: "Try a placement" });

    expect(
      pickLightestColourId([
        { id: "black", swatchHex: "#141519" },
        { id: "off-white", swatchHex: "#EAE6DC" },
      ])
    ).toBe("off-white");

    expect(framesManifest.colours[0].backdrop).toBe("dark");
    expect(framesManifest.count).toBe(144);

    expect(storyProgressToFrame(0, 120)).toBe(0);
    expect(storyProgressToFrame(0.5, 120)).toBe(60);
    expect(storyProgressToFrame(1, 120)).toBe(0);

    const loadSeq = storyProgressiveLoadOrder(120);
    expect(loadSeq.slice(0, 12)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
    expect(loadSeq.length).toBe(120);
    expect(new Set(loadSeq).size).toBe(120);
  });

  it("stabilizes frame centroids to median and clamps height-only scaling to +/-3%", () => {
    const bboxes = [
      { cx: 540, cy: 540, width: 600, height: 800, area: 1000 },
      { cx: 552, cy: 532, width: 520, height: 790, area: 950 },
      { cx: 526, cy: 549, width: 410, height: 860, area: 1050 }, // >3% height jump gets clamped cleanly
    ];
    const transforms = computeStabilizationTransforms(bboxes);
    expect(transforms[0].scale).toBeCloseTo(1, 5);
    expect(transforms[1].scale).toBeCloseTo(800 / 790, 5);
    expect(transforms[2].scale).toBeCloseTo(0.97, 5);

    const summary = summarizeStabilizationDrift(bboxes, transforms);
    expect(summary.beforeCentroidMaxPx).toBeGreaterThan(10);
    expect(summary.afterCentroidMaxPx).toBe(0);
    expect(summary.afterHeightSpreadPct).toBeLessThan(summary.beforeHeightSpreadPct);
  });
});
