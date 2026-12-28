import { describe, expect, it } from "vitest";
import { Rect } from "fabric";
import {
  PRINT_ZONES,
  clampObjectToPrintArea,
  computeImageDpiWarning,
  hydrateSnapshotSrc,
  stripHeavySrcFromSnapshot,
} from "../utils/print-area";

describe("Design Studio geometry, DPI checks, and lightweight history", () => {
  it("clamps printable objects strictly within the active print zone boundaries", () => {
    const zone = PRINT_ZONES.front;
    const rect = new Rect({
      left: 10,
      top: 10,
      width: 100,
      height: 100,
    });

    clampObjectToPrintArea(rect, zone);
    const bound = rect.getBoundingRect();
    expect(bound.left).toBeGreaterThanOrEqual(zone.rect.left - 0.5);
    expect(bound.top).toBeGreaterThanOrEqual(zone.rect.top - 0.5);
    expect(bound.left + bound.width).toBeLessThanOrEqual(zone.rect.left + zone.rect.width + 0.5);
  });

  it("flags low-resolution uploads below 200 DPI and critical uploads below 120 DPI", () => {
    const zone = PRINT_ZONES.front;
    const warn = computeImageDpiWarning({
      objectId: "layer-1",
      surface: "front",
      naturalWidth: 400,
      naturalHeight: 400,
      renderedCanvasWidth: zone.rect.width,
      renderedCanvasHeight: zone.rect.height,
      zone,
    });
    expect(warn).not.toBeNull();
    expect(warn?.severity).toBe("critical");

    const ok = computeImageDpiWarning({
      objectId: "layer-2",
      surface: "front",
      naturalWidth: 4000,
      naturalHeight: 4000,
      renderedCanvasWidth: zone.rect.width * 0.5,
      renderedCanvasHeight: zone.rect.height * 0.5,
      zone,
    });
    expect(ok).toBeNull();
  });

  it("deduplicates base64 image payloads out of history snapshots and restores them cleanly", () => {
    const cache = new Map<string, string>();
    const longDataUrl = `data:image/png;base64,${"A".repeat(400)}`;
    const snapshot = {
      version: "6.5.4",
      objects: [{ type: "Image", d19AssetId: "img-1", src: longDataUrl }],
    };

    const compact = stripHeavySrcFromSnapshot(snapshot, cache);
    expect((compact.objects as Array<{ src: string }>)[0].src).toBe("__ref:img-1");

    const hydrated = hydrateSnapshotSrc(compact, cache);
    expect((hydrated.objects as Array<{ src: string }>)[0].src).toBe(longDataUrl);
  });
});
