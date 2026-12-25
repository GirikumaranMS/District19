"use client";

/**
 * Direct-manipulation layer drawn over the garment preview (front / back view).
 * Prints are positioned in centimetres inside the side's print region; this
 * component converts pointer movement into cm and clamps through clampPrint().
 *
 * - drag a print to move it
 * - drag the corner handle to resize (aspect locked)
 * - drag the top handle to rotate (snaps to 45° steps)
 * - arrow keys nudge (Shift = 2 cm), +/- resize
 */
import React, { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import {
  clampPrint,
  getPlacementPreset,
  round1,
  type GarmentKind,
  type PlacementKey,
  type PrintGeometry,
  type PrintRegion,
} from "@/lib/customizer/config";
import type { RectPct, StudioPrint } from "./types";

interface DesignOverlayProps {
  kind: GarmentKind;
  region: PrintRegion;
  regionRect: RectPct;
  prints: StudioPrint[];
  selectedKey: PlacementKey | null;
  showRegion: boolean;
  /** Fallback (no WebGL): draw the artwork in the DOM instead of on the 3D mesh. */
  renderArtwork?: boolean;
  onSelect: (key: PlacementKey) => void;
  onChange: (key: PlacementKey, geometry: PrintGeometry) => void;
}

type DragMode = "move" | "resize" | "rotate";

interface DragState {
  mode: DragMode;
  key: PlacementKey;
  pointerId: number;
  startX: number;
  startY: number;
  start: PrintGeometry;
  pxPerCm: number;
  /** Print centre in client px. */
  cx: number;
  cy: number;
  startDist: number;
}

export default function DesignOverlay({
  kind,
  region,
  regionRect,
  prints,
  selectedKey,
  showRegion,
  renderArtwork,
  onSelect,
  onChange,
}: DesignOverlayProps) {
  const regionRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [regionPx, setRegionPx] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setRegionPx((prev) =>
          Math.abs(prev.w - rect.width) < 1 && Math.abs(prev.h - rect.height) < 1
            ? prev
            : { w: rect.width, h: rect.height }
        );
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [regionRect.width, regionRect.height, regionRect.left, regionRect.top]);

  const apply = (key: PlacementKey, g: PrintGeometry) => {
    onChange(key, clampPrint(g, getPlacementPreset(key, kind), region));
  };

  const beginDrag = (e: React.PointerEvent, print: StudioPrint, mode: DragMode) => {
    e.stopPropagation();
    e.preventDefault();
    const el = regionRef.current;
    if (!el) return;
    onSelect(print.key);
    const rect = el.getBoundingClientRect();
    const pxPerCm = rect.width / region.widthCm;
    const cx = rect.left + print.xCm * pxPerCm;
    const cy = rect.top + print.yCm * pxPerCm;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      key: print.key,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      start: { xCm: print.xCm, yCm: print.yCm, widthCm: print.widthCm, heightCm: print.heightCm, rotation: print.rotation },
      pxPerCm,
      cx,
      cy,
      startDist: Math.max(4, Math.hypot(e.clientX - cx, e.clientY - cy)),
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const s = d.start;
    if (d.mode === "move") {
      apply(d.key, {
        ...s,
        xCm: s.xCm + (e.clientX - d.startX) / d.pxPerCm,
        yCm: s.yCm + (e.clientY - d.startY) / d.pxPerCm,
      });
    } else if (d.mode === "resize") {
      const k = Math.hypot(e.clientX - d.cx, e.clientY - d.cy) / d.startDist;
      apply(d.key, { ...s, widthCm: s.widthCm * k, heightCm: s.heightCm * k });
    } else {
      let deg = (Math.atan2(e.clientY - d.cy, e.clientX - d.cx) * 180) / Math.PI + 90;
      const snap = Math.round(deg / 45) * 45;
      if (Math.abs(deg - snap) < 4) deg = snap;
      apply(d.key, { ...s, rotation: deg });
    }
  };

  const endDrag = (e: React.PointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent, p: StudioPrint) => {
    const step = e.shiftKey ? 2 : 0.5;
    const g: PrintGeometry = { xCm: p.xCm, yCm: p.yCm, widthCm: p.widthCm, heightCm: p.heightCm, rotation: p.rotation };
    let handled = true;
    switch (e.key) {
      case "ArrowLeft":
        g.xCm -= step;
        break;
      case "ArrowRight":
        g.xCm += step;
        break;
      case "ArrowUp":
        g.yCm -= step;
        break;
      case "ArrowDown":
        g.yCm += step;
        break;
      case "+":
      case "=":
        g.widthCm *= 1.05;
        g.heightCm *= 1.05;
        break;
      case "-":
      case "_":
        g.widthCm /= 1.05;
        g.heightCm /= 1.05;
        break;
      default:
        handled = false;
    }
    if (handled) {
      e.preventDefault();
      apply(p.key, g);
    }
  };

  const W = region.widthCm;
  const H = region.heightCm;

  return (
    <div className="absolute inset-0 pointer-events-none select-none">
      <div
        ref={regionRef}
        className={`absolute transition-[border-color] ${
          showRegion
            ? "border border-dashed border-neutral-800/70 shadow-[0_0_0_1px_rgba(255,255,255,0.8)]"
            : "border border-transparent"
        }`}
        style={{
          left: `${regionRect.left}%`,
          top: `${regionRect.top}%`,
          width: `${regionRect.width}%`,
          height: `${regionRect.height}%`,
        }}
      >
        {showRegion && (
          <span className="absolute -top-5 right-0 text-[9px] font-mono font-bold text-neutral-700 bg-white/90 px-1.5 py-0.5 rounded whitespace-nowrap shadow-sm">
            PRINT AREA · {W} × {H} cm
          </span>
        )}

        {prints.map((p) => {
          const selected = p.key === selectedKey;
          const preset = getPlacementPreset(p.key, kind);
          const hasArt = !!p.artwork;
          const boxWidthPx = regionPx.w > 0 ? (p.widthCm / W) * regionPx.w : 100;
          const boxHeightPx = regionPx.h > 0 ? (p.heightCm / H) * regionPx.h : 100;
          const labelFontPx = Math.max(7, Math.min(11, Math.floor(boxWidthPx / 8.5)));
          const showSizeLine = p.widthCm > 12 && boxWidthPx >= 64 && boxHeightPx >= 46;
          return (
            <div
              key={p.key}
              role="button"
              tabIndex={0}
              aria-label={`${preset.label}: ${round1(p.widthCm)} by ${round1(p.heightCm)} centimetres. Drag to move, arrow keys to nudge.`}
              aria-pressed={selected}
              onPointerDown={(e) => beginDrag(e, p, "move")}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={(e) => onKeyDown(e, p)}
              onFocus={() => onSelect(p.key)}
              className={`absolute pointer-events-auto touch-none cursor-move outline-none ${
                selected
                  ? "z-20 border-[1.5px] border-neutral-900 shadow-[0_0_0_1px_rgba(255,255,255,0.85)]"
                  : hasArt
                    ? "z-10 border border-transparent hover:border-neutral-900/70 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.7)]"
                    : "z-10 border border-dashed border-neutral-800/80 bg-white/30 shadow-[0_0_0_1px_rgba(255,255,255,0.6)]"
              } focus-visible:ring-2 focus-visible:ring-black`}
              style={{
                left: `${((p.xCm - p.widthCm / 2) / W) * 100}%`,
                top: `${((p.yCm - p.heightCm / 2) / H) * 100}%`,
                width: `${(p.widthCm / W) * 100}%`,
                height: `${(p.heightCm / H) * 100}%`,
                transform: `rotate(${p.rotation}deg)`,
              }}
            >
              {renderArtwork && p.artwork && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.artwork.previewSrc} alt="" draggable={false} className="w-full h-full object-fill pointer-events-none" />
              )}

              {!hasArt && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1.5 py-2 pointer-events-none overflow-hidden">
                  <span
                    className="font-black tracking-wide text-neutral-900 uppercase drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)] leading-tight whitespace-normal break-words max-w-full"
                    style={{ fontSize: `${labelFontPx}px` }}
                  >
                    {p.key === "brand_logo" ? "LOGO" : "YOUR DESIGN"}
                  </span>
                  {showSizeLine && (
                    <span className="text-[9px] text-neutral-800 font-mono font-bold drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)] mt-0.5">
                      {round1(p.widthCm)} × {round1(p.heightCm)} cm
                    </span>
                  )}
                </div>
              )}

              {selected && (
                <>
                  {/* Rotate handle placed cleanly BELOW the box so it never touches the collar or hood drawstrings */}
                  <span className="absolute left-1/2 -bottom-3 w-px h-3 bg-neutral-900/70 pointer-events-none" />
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Rotate print"
                    onPointerDown={(e) => beginDrag(e, p, "rotate")}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className="absolute left-1/2 -bottom-8 -translate-x-1/2 w-6 h-6 rounded-full bg-white border border-black/70 shadow flex items-center justify-center cursor-grab touch-none"
                  >
                    <RotateCw className="w-3 h-3 text-black" />
                  </button>
                  {/* size readout tucked neatly below the rotate stem */}
                  <span
                    className="absolute left-1/2 -bottom-[52px] whitespace-nowrap bg-black text-white text-[9px] font-mono font-bold px-1.5 py-0.5 rounded pointer-events-none"
                    style={{ transform: `translateX(-50%) rotate(${-p.rotation}deg)` }}
                  >
                    {round1(p.widthCm)} × {round1(p.heightCm)} cm
                  </span>
                  {/* resize handle */}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Resize print"
                    onPointerDown={(e) => beginDrag(e, p, "resize")}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className="absolute -right-2 -bottom-2 w-4 h-4 rounded-sm bg-white border border-black/60 shadow cursor-nwse-resize touch-none"
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
