"use client";

/**
 * Shared <GarmentViewer360 /> — single continuous 0–360° viewer used by both the
 * homepage "Know Your Print" section and the Custom Studio 360° tab.
 *
 * Implements Path C (discrete nearest-frame snap, zero blending between frames)
 * so ghosting never occurs at any angle:
 * - "sequence" source: uses progressive 144/72 WebP frames (2.5° / 5° resolution)
 * - "cutout" source: uses composited front/side/back/mirrored-side studio views (90° views)
 *
 * Future Path A hook: when `model360Url` (Draco/meshopt GLB) is supplied for all
 * garments, this single component mounts Three.js R3F/Canvas cleanly in place.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Move3d, Pause, Play, RotateCcw } from "lucide-react";
import {
  angleToFrame,
  loadOrder,
  nearestFrameIndex,
  nearestReady,
  normalizeDeg,
  pickViewTargetAngle,
  shortestAngleDelta,
  frameUrl,
  type FrameSet,
  type Tee360Manifest,
  type TeeViewFace,
} from "@/components/home/tee360/frames";
import type { MockupView } from "@/lib/customizer/mockups";

export type Viewer360CutoutRenderFn = (
  view: MockupView,
  dim: number,
  mirrorX?: boolean
) => HTMLCanvasElement | null;

export interface GarmentViewer360Props {
  /** Render source mode: pre-rendered turntable WebPs or multi-view tinted cutouts. */
  source:
    | {
        kind: "sequence";
        manifest: Tee360Manifest;
        posterSrc: string;
        posterSrcSet?: string;
        alt: string;
      }
    | {
        kind: "cutout";
        renderView: Viewer360CutoutRenderFn;
        designVersion?: number;
        garmentKey: string;
        colorKey: string;
        surface?: "light" | "dark";
        alt: string;
      };
  /** Optional model URL reserved for Path A GLB models once all 3 garments are supplied. */
  model360Url?: string | null;
  /** Controlled target angle (e.g. from scroll or tab press). */
  controlledAngle?: number;
  /** Notify parent on every interactive angle change (0..360). */
  onAngleChange?: (deg: number) => void;
  /** Called once interactive drag starts (useful to lock scroll-spin on home). */
  onUserInteract?: () => void;
  /** Visual surface styling ("dark" on homepage, "light" on Custom Studio). */
  surface?: "light" | "dark";
  /** Renders built-in Studio HUD (000° badge, play/pause, reset, Front/Side/Back shortcuts). */
  showHud?: boolean;
  /** Enable idle auto-rotation (disabled automatically when reduced-motion is set). */
  defaultAutoSpin?: boolean;
  /** Draw-layer overlays aligned 1:1 to the square viewer stage. */
  children?: React.ReactNode;
  className?: string;
}

const MAX_PARALLEL_LOADS = 6;
const TAB_TWEEN_MS = 600;
const DRAG_DEG_PER_PX = 0.55;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export default function GarmentViewer360({
  source,
  controlledAngle,
  onAngleChange,
  onUserInteract,
  surface = "dark",
  showHud = false,
  defaultAutoSpin = false,
  children,
  className,
}: GarmentViewer360Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [ready, setReady] = useState(false);
  const [displayDeg, setDisplayDeg] = useState(() => Math.round(normalizeDeg(controlledAngle ?? 0)));
  const [autoSpin, setAutoSpin] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const angleRef = useRef<number>(normalizeDeg(controlledAngle ?? 0));
  const velocityRef = useRef<number>(0);
  const tweenRef = useRef<{
    startDeg: number;
    deltaDeg: number;
    startTime: number;
    duration: number;
  } | null>(null);
  const dragRef = useRef<{ id: number; lastX: number } | null>(null);
  const onAngleChangeRef = useRef(onAngleChange);
  const onInteractRef = useRef(onUserInteract);
  onAngleChangeRef.current = onAngleChange;
  onInteractRef.current = onUserInteract;

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      setAutoSpin(defaultAutoSpin && !mq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [defaultAutoSpin]);

  // Helper to emit updated angle cleanly without flooding React if unchanged
  const lastReportedRef = useRef<number>(-1);
  const emitAngle = useCallback((deg: number) => {
    const norm = normalizeDeg(deg);
    angleRef.current = norm;
    onAngleChangeRef.current?.(norm);
    const rounded = Math.round(norm) % 360;
    if (rounded !== lastReportedRef.current) {
      lastReportedRef.current = rounded;
      setDisplayDeg(rounded);
    }
  }, []);

  // Main render & IntersectionObserver lifecycle
  const kickDrawRef = useRef<() => void>(() => {});
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  // Respond cleanly to parent-controlled angle changes (scroll or eased preset triggers)
  useEffect(() => {
    if (typeof controlledAngle !== "number") return;
    // Ignore echoed callbacks while dragging or already near target
    if (dragRef.current || tweenRef.current) return;
    const norm = normalizeDeg(controlledAngle);
    if (Math.abs(shortestAngleDelta(angleRef.current, norm)) < 0.05) return;
    angleRef.current = norm;
    lastReportedRef.current = Math.round(norm) % 360;
    setDisplayDeg(lastReportedRef.current);
    kickDrawRef.current();
  }, [controlledAngle]);

  const seqManifestProp = source.kind === "sequence" ? source.manifest : null;

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let disposed = false;
    let visible = true;
    let raf = 0;
    let dpr = 1;
    let w = 0;
    let h = 0;
    let needsDraw = true;
    let lastTime = performance.now();

    // Progressive sequence loader (only used when source.kind === "sequence")
    let seqSet: FrameSet | null = null;
    let seqImages: (HTMLImageElement | null)[] = [];
    let seqStarted = false;
    const seqManifest = seqManifestProp;

    const isSeqReady = (i: number) => {
      const img = seqImages[i];
      return !!img && img.naturalWidth > 0;
    };

    const startSequenceLoad = () => {
      if (seqStarted || !seqManifest) return;
      seqStarted = true;
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      const frames =
        window.innerWidth < 768 || conn?.saveData ? seqManifest.sets.mobile : seqManifest.sets.desktop;
      seqSet = frames;
      seqImages = new Array(frames.count).fill(null);
      const queue = loadOrder(frames.count);
      let inFlight = 0;

      const pump = () => {
        while (!disposed && inFlight < MAX_PARALLEL_LOADS && queue.length) {
          const idx = queue.shift()!;
          const img = new Image();
          img.decoding = "async";
          img.src = frameUrl(frames, idx, seqManifest.version);
          inFlight++;
          img
            .decode()
            .then(() => {
              if (disposed) return;
              seqImages[idx] = img;
              needsDraw = true;
              kick();
            })
            .catch(() => {})
            .finally(() => {
              inFlight--;
              pump();
            });
        }
      };
      pump();
    };

    const drawDiscrete = () => {
      const curSource = sourceRef.current;
      if (w <= 0 || h <= 0) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);

      const deg = normalizeDeg(angleRef.current);

      if (curSource.kind === "sequence") {
        if (!seqSet) return;
        const targetIdx = nearestFrameIndex(deg, seqSet.count);
        const readyIdx = nearestReady(targetIdx, seqSet.count, isSeqReady);
        if (readyIdx < 0) return;
        const side = Math.min(w, h);
        const ox = (w - side) / 2;
        const oy = (h - side) / 2;
        // Strict single-frame draw: ZERO second-frame alpha blend (eliminates ghosting)
        ctx.drawImage(seqImages[readyIdx]!, ox, oy, side, side);
        setReady(true);
        return;
      }

      // Cutout discrete-view snap (0° front, 90° side, 180° back, 270° mirrored-side)
      const stops: Array<{ deg: number; view: MockupView; mirror: boolean }> = [
        { deg: 0, view: "front", mirror: false },
        { deg: 90, view: "side", mirror: false },
        { deg: 180, view: "back", mirror: false },
        { deg: 270, view: "side", mirror: true },
      ];

      let best = stops[0];
      let bestDist = 360;
      let signedOffset = 0;
      for (const s of stops) {
        const diff = shortestAngleDelta(s.deg, deg);
        const absDiff = Math.abs(diff);
        if (absDiff < bestDist) {
          bestDist = absDiff;
          best = s;
          signedOffset = diff;
        }
      }

      const squarePx = Math.min(w, h);
      const dim = Math.max(1, Math.round(squarePx * dpr));
      const viewCanvas = curSource.renderView(best.view, dim, best.mirror);
      if (!viewCanvas) return;

      // Subtle perspective foreshortening inside [-45°, +45°] around the single snapped stop
      // while NEVER rendering a second overlapping frame.
      const radOffset = (signedOffset * Math.PI) / 180;
      const scaleX = Math.max(0.76, Math.cos(radOffset * 0.65));
      const offsetX = (w - squarePx) / 2;
      const offsetY = (h - squarePx) / 2;

      // Floor shadow anchored to squarePx
      const shadowCx = w / 2;
      const shadowCy = offsetY + squarePx * 0.875;
      const shadowRx = squarePx * 0.34 * scaleX;
      const shadowRy = Math.max(5, squarePx * 0.02);
      ctx.save();
      const grad = ctx.createRadialGradient(shadowCx, shadowCy, 2, shadowCx, shadowCy, shadowRx);
      grad.addColorStop(0, surface === "dark" ? "rgba(0,0,0,0.68)" : "rgba(0,0,0,0.14)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.translate(shadowCx, shadowCy);
      ctx.scale(1, shadowRy / Math.max(1, shadowRx));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, shadowRx), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(offsetX + squarePx / 2, offsetY);
      ctx.scale(scaleX, 1);
      ctx.drawImage(viewCanvas, -squarePx / 2, 0, squarePx, squarePx);
      ctx.restore();
      setReady(true);
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      let moving = false;

      if (tweenRef.current) {
        const tw = tweenRef.current;
        const rawT = Math.min(1, (now - tw.startTime) / tw.duration);
        const eased = easeOutCubic(rawT);
        const nextDeg = normalizeDeg(tw.startDeg + tw.deltaDeg * eased);
        emitAngle(nextDeg);
        needsDraw = true;
        if (rawT >= 1) {
          emitAngle(normalizeDeg(tw.startDeg + tw.deltaDeg));
          tweenRef.current = null;
        } else {
          moving = true;
        }
      } else if (!dragRef.current) {
        if (Math.abs(velocityRef.current) > 0.12) {
          emitAngle(angleRef.current + velocityRef.current);
          velocityRef.current *= 0.91;
          needsDraw = true;
          moving = true;
        } else {
          velocityRef.current = 0;
          if (autoSpinRef.current) {
            emitAngle(angleRef.current + dt * 36);
            needsDraw = true;
            moving = true;
          }
        }
      }

      if (needsDraw) {
        needsDraw = false;
        drawDiscrete();
      }

      if ((moving || autoSpinRef.current) && visible && !disposed) {
        raf = requestAnimationFrame(tick);
      }
    };

    const kick = () => {
      if (!raf && (visible || needsDraw) && !disposed) {
        lastTime = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    kickDrawRef.current = () => {
      needsDraw = true;
      kick();
    };

    const resize = () => {
      const box = stage.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, box.width);
      h = Math.max(1, box.height);
      const pxW = Math.max(1, Math.round(w * dpr));
      const pxH = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
      needsDraw = true;
      kick();
    };

    const visObs = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
        if (visible) {
          if (seqManifest && !seqStarted) startSequenceLoad();
          needsDraw = true;
          kick();
        }
      },
      { rootMargin: "100% 0px 100% 0px" }
    );
    visObs.observe(stage);

    const resizeObs = new ResizeObserver(resize);
    resizeObs.observe(stage);
    resize();

    if (seqManifest) startSequenceLoad();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      visObs.disconnect();
      resizeObs.disconnect();
    };
  }, [emitAngle, surface, source.kind, seqManifestProp]);

  // Redraw cutout views whenever design, garment, or colour changes
  const designVer = source.kind === "cutout" ? source.designVersion ?? 0 : 0;
  const gKey = source.kind === "cutout" ? `${source.garmentKey}:${source.colorKey}` : "seq";
  useEffect(() => {
    kickDrawRef.current();
  }, [designVer, gKey, autoSpin]);

  const animateTo = useCallback(
    (targetDeg: number) => {
      onInteractRef.current?.();
      setAutoSpin(false);
      velocityRef.current = 0;
      const delta = shortestAngleDelta(angleRef.current, targetDeg);
      if (reducedMotion || Math.abs(delta) < 0.2) {
        tweenRef.current = null;
        emitAngle(targetDeg);
        kickDrawRef.current();
        return;
      }
      tweenRef.current = {
        startDeg: angleRef.current,
        deltaDeg: delta,
        startTime: performance.now(),
        duration: TAB_TWEEN_MS,
      };
      kickDrawRef.current();
    },
    [emitAngle, reducedMotion]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element | null)?.closest("a,button")) return;
    onInteractRef.current?.();
    setAutoSpin(false);
    setHasDragged(true);
    tweenRef.current = null;
    velocityRef.current = 0;
    dragRef.current = { id: e.pointerId, lastX: e.clientX };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    const delta = dx * DRAG_DEG_PER_PX;
    velocityRef.current = delta;
    emitAngle(angleRef.current + delta);
    kickDrawRef.current();
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id !== e.pointerId) return;
    dragRef.current = null;
    kickDrawRef.current();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const step = e.shiftKey ? 15 : 1;
      onInteractRef.current?.();
      setAutoSpin(false);
      tweenRef.current = null;
      velocityRef.current = 0;
      emitAngle(angleRef.current + (e.key === "ArrowRight" ? step : -step));
      kickDrawRef.current();
    } else if (e.key === " " && showHud) {
      e.preventDefault();
      setAutoSpin((v) => !v);
    }
  };

  const jumpToFace = (face: TeeViewFace) => {
    animateTo(pickViewTargetAngle(face, angleRef.current));
  };

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      role="img"
      aria-label={source.alt}
      className={`relative w-full h-full select-none touch-pan-y cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${className ?? ""}`}
    >
      {/* Skeleton while initial frame loads */}
      {!ready && (
        <div
          aria-hidden="true"
          className={`absolute inset-4 rounded-xl animate-pulse ${
            surface === "dark" ? "bg-neutral-800/60" : "bg-neutral-200/80"
          }`}
        />
      )}

      {/* Sequence poster fallback & reduced-motion base */}
      {source.kind === "sequence" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={source.posterSrc}
          srcSet={source.posterSrcSet}
          sizes="(min-width: 1024px) 440px, 84vw"
          alt={source.alt}
          width={source.manifest.sets.desktop.size}
          height={source.manifest.sets.desktop.size}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300 ${
            ready ? "opacity-0" : "opacity-100"
          } motion-reduce:opacity-100`}
        />
      )}

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full transition-opacity duration-200 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />

      {children}

      {showHud && (
        <>
          <div className="absolute left-3 bottom-3 z-20 flex items-center gap-1.5">
            <span
              className="min-w-[48px] text-center bg-black text-white text-[11px] font-bold font-mono px-2.5 py-1 rounded-full shadow-sm tabular-nums"
              aria-live="polite"
            >
              {String(displayDeg).padStart(3, "0")}°
            </span>
            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              className="w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-sm flex items-center justify-center text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              aria-label={autoSpin ? "Pause 360 rotation" : "Auto-rotate 360 view"}
              title={autoSpin ? "Pause rotation" : "Auto-rotate"}
            >
              {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => animateTo(0)}
              className="w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-sm flex items-center justify-center text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              aria-label="Reset 360 view to front"
              title="Reset to Front (0°)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="absolute right-3 bottom-3 z-20 flex items-center gap-1">
            {(
              [
                { id: "front", label: "Front" },
                { id: "side", label: "Side" },
                { id: "back", label: "Back" },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => jumpToFace(b.id)}
                className="text-[10px] font-bold uppercase tracking-wide bg-white/95 backdrop-blur border border-neutral-200 text-neutral-800 hover:text-black hover:border-neutral-400 px-2.5 py-1.5 rounded-full shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {b.label}
              </button>
            ))}
          </div>
          {!hasDragged && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/80 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full">
              <Move3d className="w-3.5 h-3.5" />
              Drag or use ← → keys
            </div>
          )}
        </>
      )}
    </div>
  );
}
