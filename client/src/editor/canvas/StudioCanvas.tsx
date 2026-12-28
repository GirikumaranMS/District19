import React from "react";
import { AlertTriangle, Eye, EyeOff, ZoomIn, ZoomOut } from "lucide-react";
import { useStudioStore } from "../stores/studio-store";
import {
  CANVAS_STAGE_HEIGHT,
  CANVAS_STAGE_WIDTH,
  PRINT_ZONES,
  resolveGarmentMockupUrl,
} from "../utils/print-area";

export function StudioCanvas({
  canvasElRef,
}: {
  canvasElRef: React.RefObject<HTMLCanvasElement>;
}) {
  const activeSurface = useStudioStore((s) => s.activeSurface);
  const garmentColor = useStudioStore((s) => s.garmentColor);
  const zoom = useStudioStore((s) => s.zoom);
  const showPrintGuides = useStudioStore((s) => s.showPrintGuides);
  const dpiWarnings = useStudioStore((s) => s.dpiWarnings);
  const setZoom = useStudioStore((s) => s.setZoom);
  const setShowPrintGuides = useStudioStore((s) => s.setShowPrintGuides);

  const zone = PRINT_ZONES[activeSurface];
  const mockupUrl = resolveGarmentMockupUrl(garmentColor, activeSurface);
  const surfaceWarnings = dpiWarnings.filter((w) => w.surface === activeSurface);

  return (
    <div className="relative flex-1 flex flex-col bg-[#080808] overflow-hidden select-none">
      {/* Top Floating Canvas Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-[#0D0D0D]">
        <div className="flex items-center gap-3 text-[11px] font-mono text-neutral-300">
          <span className="text-amber-400 font-bold uppercase">{zone.label}</span>
          <span className="text-neutral-500">|</span>
          <span>
            Print Area: {zone.widthCm} × {zone.heightCm} cm
          </span>
          <span className="text-neutral-500 hidden sm:inline">|</span>
          <span className="hidden sm:inline text-neutral-400">
            {zone.surchargeInr > 0 ? `+₹${zone.surchargeInr} print hit` : "Included in base price"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrintGuides(!showPrintGuides)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-white/15 bg-[#161616] text-[11px] font-mono text-neutral-200 hover:border-amber-400/50"
          >
            {showPrintGuides ? <Eye className="w-3.5 h-3.5 text-amber-400" /> : <EyeOff className="w-3.5 h-3.5" />}
            Guides
          </button>

          <div className="flex items-center rounded border border-white/15 bg-[#161616]">
            <button
              type="button"
              onClick={() => setZoom(zoom - 0.15)}
              aria-label="Zoom out"
              className="p-1.5 text-neutral-300 hover:text-white"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-2 text-[11px] font-mono text-neutral-200 hover:text-amber-400"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom(zoom + 0.15)}
              aria-label="Zoom in"
              className="p-1.5 text-neutral-300 hover:text-white"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* DPI Resolution Warning Banner */}
      {surfaceWarnings.length > 0 && (
        <div className="px-4 py-2 bg-amber-400/10 border-b border-amber-400/30 flex items-center gap-2 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{surfaceWarnings[0].message}</span>
        </div>
      )}

      {/* Centered Viewport Stage */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8 bg-[radial-gradient(ellipse_at_center,#181818_0%,#080808_70%)]">
        <div
          className="relative shrink-0 rounded-xl shadow-2xl border border-white/10 bg-[#121212] transition-transform duration-150"
          style={{
            width: CANVAS_STAGE_WIDTH,
            height: CANVAS_STAGE_HEIGHT,
            transform: `scale(${zoom})`,
            transformOrigin: "center center",
          }}
        >
          {/* Garment Mockup Base Image (excluded from production print PNG exports) */}
          <img
            src={mockupUrl}
            alt={`${garmentColor} ${zone.label} garment mockup`}
            className="pointer-events-none absolute inset-0 w-full h-full object-contain p-6 opacity-95"
            draggable={false}
          />

          {/* Printable Boundary Overlay */}
          {showPrintGuides && (
            <div
              className="pointer-events-none absolute border-2 border-dashed border-amber-400/75 rounded-sm bg-amber-400/[0.03]"
              style={{
                left: zone.rect.left,
                top: zone.rect.top,
                width: zone.rect.width,
                height: zone.rect.height,
              }}
            >
              <span className="absolute -top-5 left-0 text-[10px] font-mono uppercase tracking-wider text-amber-400 bg-black/80 px-1.5 py-0.5 rounded">
                {zone.label} ({zone.widthCm}×{zone.heightCm} cm)
              </span>
            </div>
          )}

          {/* Fabric.js Interactive Layer Canvas */}
          <div className="absolute inset-0">
            <canvas ref={canvasElRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
