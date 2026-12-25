"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Layers, Mouse } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import {
  FALLBACK_STORY_PLACEHOLDER,
  STORY_RECOMMENDED_METHODS,
  STORY_SCROLL_HINT_TEXT,
  STORY_SKIP_LINK_TEXT,
  buildStoryStudioHref,
  formatStoryCanvasAriaLabel,
  getActiveStoryBeat,
  getStoryBeatsForFit,
  pickLightestColourId,
  resolveBeatZones,
  storyProgressToFrame,
  storyProgressiveLoadOrder,
  type PrintStoryBeat,
} from "@/config/print-story";
import rawFramesManifest from "@/public/assets/360/frames/frames.json";
import { clamp01 } from "@/components/home/tee360/frames";
import { FrameBitmapLru, decodeBlobToFrameEntry } from "@/components/home/tee360/frame-lru";
import {
  DEFAULT_RIPPLE_CONFIG,
  RippleStage,
  type NormalizedBBox,
} from "@/components/home/RippleStage";

export interface StoryFramesColor {
  id: string;
  label: string;
  swatchHex: string;
  backdrop?: "dark" | "light";
  fit?: "regular" | "oversized";
  garmentBBox?: NormalizedBBox;
  desktopPattern: string;
  mobilePattern: string;
  posterSrc?: string;
  placeholderDataUrl?: string;
}

export interface StoryFramesManifest {
  version: string;
  count: number;
  mobileCount?: number;
  zeroIndexed?: boolean;
  sizes: { desktop: number; mobile: number };
  blendMode?: string;
  colours: StoryFramesColor[];
}

const FRAMES_MANIFEST = rawFramesManifest as StoryFramesManifest;
const DEFAULT_GARMENT_BBOX: NormalizedBBox = { x: 0.2019, y: 0.1694, w: 0.5954, h: 0.6889 };
const MAX_PARALLEL_FETCHES = 6;
const LERP_FACTOR = 0.12;
const POSTER_TIMEOUT_MS = 3000;
const LRU_MAX_DECODED = 10;

export function PrintStory360() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [activeColourId, setActiveColourId] = useState<string>(() => {
    const oversized = FRAMES_MANIFEST.colours.filter((c) => c.fit === "oversized");
    return pickLightestColourId(oversized.length > 0 ? oversized : FRAMES_MANIFEST.colours);
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [displayAngle, setDisplayAngle] = useState<number>(0);
  const [desiredFrameIdx, setDesiredFrameIdx] = useState<number>(0);
  const [activeBitmapState, setActiveBitmapState] = useState<{
    idx: number;
    bitmap: ImageBitmap | HTMLImageElement | null;
  }>({ idx: 0, bitmap: null });
  const [sourceSize, setSourceSize] = useState<number>(FRAMES_MANIFEST.sizes.desktop);
  const [firstFrameReady, setFirstFrameReady] = useState<boolean>(false);
  const [posterFallbackActive, setPosterFallbackActive] = useState<boolean>(false);
  const [hasScrolledHintDismissed, setHasScrolledHintDismissed] = useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");
  const [isDebugMode, setIsDebugMode] = useState<boolean>(false);
  const [debugStats, setDebugStats] = useState<{
    frameIdx: number;
    loadedBlobs: number;
    decodedLru: number;
    failed: number;
    mode: "webgl2" | "2d";
    simSize: number;
  }>({ frameIdx: 0, loadedBlobs: 0, decodedLru: 0, failed: 0, mode: "webgl2", simSize: 256 });

  const compressedBlobsRef = useRef<(Blob | null)[]>([]);
  const lruRef = useRef<FrameBitmapLru>(new FrameBitmapLru(LRU_MAX_DECODED));
  const decodingSetRef = useRef<Set<number>>(new Set());
  const activeCountRef = useRef<number>(FRAMES_MANIFEST.count);
  const desiredFrameIdxRef = useRef<number>(0);
  const hasDrawnOnceRef = useRef<boolean>(false);

  const targetAngleRef = useRef<number>(0);
  const smoothedAngleRef = useRef<number>(0);
  const visibleInViewportRef = useRef<boolean>(true);
  const kickScrollRafRef = useRef<() => void>(() => {});
  const lastAnnouncedBeatRef = useRef<string>("intro");

  // Detect prefers-reduced-motion and dev-only ?debug=1
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (process.env.NODE_ENV !== "production") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("debug") === "1") setIsDebugMode(true);
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const activeColourEntry: StoryFramesColor = useMemo(
    () =>
      FRAMES_MANIFEST.colours.find((c) => c.id === activeColourId) ||
      FRAMES_MANIFEST.colours[0],
    [activeColourId]
  );

  const activeBackdrop: "dark" | "light" =
    activeColourEntry.backdrop === "light" ? "light" : "dark";
  const activeFit: "regular" | "oversized" =
    activeColourEntry.fit === "oversized" ? "oversized" : "regular";
  const garmentBBox: NormalizedBBox = activeColourEntry.garmentBBox || DEFAULT_GARMENT_BBOX;
  const storyBeats = useMemo(() => getStoryBeatsForFit(activeFit), [activeFit]);

  const activePlaceholder =
    activeColourEntry.placeholderDataUrl || FALLBACK_STORY_PLACEHOLDER;
  const activePosterUrl =
    activeColourEntry.posterSrc ||
    activeColourEntry.desktopPattern.replace(
      "{frame}",
      String(FRAMES_MANIFEST.zeroIndexed === false ? 1 : 0).padStart(4, "0")
    );

  // Decode target frame + ±2 neighbours into 10-slot LRU cleanly without retaining 120 decoded bitmaps
  const syncDecodedLru = useCallback((centerIdx: number, count: number) => {
    const lru = lruRef.current;
    const hit = lru.nearest(centerIdx, count);
    if (hit) {
      setActiveBitmapState((prev) =>
        prev.idx === hit.index && prev.bitmap === hit.bitmap
          ? prev
          : { idx: hit.index, bitmap: hit.bitmap }
      );
    }

    const candidates = [centerIdx, centerIdx + 1, centerIdx - 1, centerIdx + 2, centerIdx - 2]
      .map((i) => ((i % count) + count) % count)
      .filter((v, idx, arr) => arr.indexOf(v) === idx);

    for (const idx of candidates) {
      if (lru.has(idx) || decodingSetRef.current.has(idx)) continue;
      const blob = compressedBlobsRef.current[idx];
      if (!blob) continue;

      decodingSetRef.current.add(idx);
      void decodeBlobToFrameEntry(blob)
        .then((entry) => {
          if (!compressedBlobsRef.current[idx]) {
            entry.dispose();
            return;
          }
          lru.set(idx, entry);
          setDebugStats((prev) => ({ ...prev, decodedLru: lru.size }));
          const curDesired = desiredFrameIdxRef.current;
          if (idx === curDesired || !hasDrawnOnceRef.current) {
            const best = lru.nearest(curDesired, activeCountRef.current);
            if (best) {
              setActiveBitmapState({ idx: best.index, bitmap: best.bitmap });
            }
          }
        })
        .catch(() => undefined)
        .finally(() => {
          decodingSetRef.current.delete(idx);
        });
    }
  }, []);

  // Compressed frame fetcher + progressive load order (0, 10th, 20th... first) + 3s poster failsafe
  useEffect(() => {
    const stage = stageRef.current;
    const lru = lruRef.current;
    if (!stage) return;

    let disposed = false;
    let startedLoad = false;
    let loadedCount = 0;
    let failedCount = 0;
    let posterTimer: number | null = null;

    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const isMobileViewport = window.innerWidth < 768 || Boolean(conn?.saveData);
    const count = isMobileViewport
      ? Math.max(1, FRAMES_MANIFEST.mobileCount ?? FRAMES_MANIFEST.count)
      : Math.max(1, FRAMES_MANIFEST.count);
    const resolvedSize = isMobileViewport
      ? FRAMES_MANIFEST.sizes.mobile
      : FRAMES_MANIFEST.sizes.desktop;

    activeCountRef.current = count;
    setSourceSize(resolvedSize);
    compressedBlobsRef.current = new Array(count).fill(null);
    decodingSetRef.current.clear();
    lruRef.current.clear();
    hasDrawnOnceRef.current = false;
    setActiveBitmapState({ idx: 0, bitmap: null });
    setFirstFrameReady(false);
    setPosterFallbackActive(false);

    const resolveUrl = (idx: number): string => {
      const pattern = isMobileViewport
        ? activeColourEntry.mobilePattern
        : activeColourEntry.desktopPattern;
      const n = FRAMES_MANIFEST.zeroIndexed !== false ? idx : idx + 1;
      const padded = String(n).padStart(4, "0");
      return `${pattern.replace("{frame}", padded)}?v=${encodeURIComponent(FRAMES_MANIFEST.version)}`;
    };

    const armPosterTimer = () => {
      if (posterTimer !== null || hasDrawnOnceRef.current) return;
      posterTimer = window.setTimeout(() => {
        if (!disposed && !hasDrawnOnceRef.current) {
          setPosterFallbackActive(true);
          console.error(
            `[PrintStory360] Timed out waiting ${POSTER_TIMEOUT_MS}ms for 360 frames; rendering static poster: ${activePosterUrl}`
          );
        }
      }, POSTER_TIMEOUT_MS);
    };

    let pumpQueue = () => {};

    const startLoad = () => {
      if (startedLoad) return;
      startedLoad = true;
      const queue = storyProgressiveLoadOrder(count);
      let inFlight = 0;

      const pump = () => {
        while (
          !disposed &&
          (visibleInViewportRef.current || queue[0] === 0) &&
          inFlight < MAX_PARALLEL_FETCHES &&
          queue.length > 0
        ) {
          const idx = queue.shift()!;
          inFlight++;
          fetch(resolveUrl(idx))
            .then((res) => {
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              return res.blob();
            })
            .then((blob) => {
              if (disposed) return;
              compressedBlobsRef.current[idx] = blob;
              loadedCount++;
              setDebugStats((prev) => ({
                ...prev,
                loadedBlobs: loadedCount,
                failed: failedCount,
              }));
              const d = desiredFrameIdxRef.current;
              const dist = Math.min(Math.abs(idx - d), count - Math.abs(idx - d));
              if (idx === 0 || dist <= 2 || !hasDrawnOnceRef.current) {
                syncDecodedLru(d, count);
              }
            })
            .catch(() => {
              if (disposed) return;
              failedCount++;
              setDebugStats((prev) => ({
                ...prev,
                loadedBlobs: loadedCount,
                failed: failedCount,
              }));
            })
            .finally(() => {
              inFlight--;
              pump();
            });
        }
      };
      pumpQueue = pump;
      pump();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visibleInViewportRef.current = Boolean(entry?.isIntersecting);
        if (visibleInViewportRef.current) {
          armPosterTimer();
          startLoad();
          pumpQueue();
        }
      },
      { rootMargin: "120% 0px 120% 0px" }
    );
    io.observe(stage);
    startLoad();

    return () => {
      disposed = true;
      if (posterTimer !== null) window.clearTimeout(posterTimer);
      io.disconnect();
      lru.clear();
      compressedBlobsRef.current = [];
    };
  }, [activeColourEntry, activePosterUrl, syncDecodedLru]);

  // Trigger LRU decode whenever desiredFrameIdx updates
  useEffect(() => {
    desiredFrameIdxRef.current = desiredFrameIdx;
    syncDecodedLru(desiredFrameIdx, activeCountRef.current);
  }, [desiredFrameIdx, syncDecodedLru]);

  // Scroll listener + lightweight angle lerp loop (sleeps completely once settled)
  useEffect(() => {
    if (reducedMotion) return;

    let disposed = false;
    let raf = 0;

    const tickLerp = () => {
      raf = 0;
      if (disposed) return;
      const target = targetAngleRef.current;
      const curr = smoothedAngleRef.current;
      const diff = target - curr;
      let nextAngle = target;

      if (Math.abs(diff) > 0.35) {
        nextAngle = curr + diff * LERP_FACTOR;
        smoothedAngleRef.current = nextAngle;
        setDisplayAngle(nextAngle);
        raf = requestAnimationFrame(tickLerp);
      } else if (curr !== target) {
        smoothedAngleRef.current = target;
        setDisplayAngle(target);
      }

      const progress = clamp01(nextAngle / 360);
      const nextFrameIdx = storyProgressToFrame(progress, activeCountRef.current);
      if (nextFrameIdx !== desiredFrameIdxRef.current) {
        setDesiredFrameIdx(nextFrameIdx);
      }
    };

    const kick = () => {
      if (!raf && !disposed) {
        raf = requestAnimationFrame(tickLerp);
      }
    };
    kickScrollRafRef.current = kick;

    const updateFromScroll = () => {
      const wrapper = wrapperRef.current;
      const stage = stageRef.current;
      if (!wrapper || !stage) return;

      const wrapperRect = wrapper.getBoundingClientRect();
      const stageH = stage.clientHeight || window.innerHeight;
      const headerTop = parseFloat(window.getComputedStyle(stage).top || "0") || 0;

      const scrollable = Math.max(1, wrapperRect.height - stageH);
      const traveled = headerTop - wrapperRect.top;
      const p = clamp01(traveled / scrollable);
      targetAngleRef.current = p * 360;
      if (p > 0.01) setHasScrolledHintDismissed(true);
      kick();
    };

    window.addEventListener("scroll", updateFromScroll, { passive: true });
    window.addEventListener("resize", updateFromScroll, { passive: true });
    updateFromScroll();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", updateFromScroll);
      window.removeEventListener("resize", updateFromScroll);
    };
  }, [reducedMotion]);

  const handleDrawSuccess = useCallback((drawnIdx: number) => {
    hasDrawnOnceRef.current = true;
    setPosterFallbackActive(false);
    setFirstFrameReady(true);
    setDebugStats((prev) => ({ ...prev, frameIdx: drawnIdx }));
  }, []);

  const handleRippleTelemetry = useCallback(
    (info: { mode: "webgl2" | "2d"; simSize: number }) => {
      setDebugStats((prev) =>
        prev.mode === info.mode && prev.simSize === info.simSize
          ? prev
          : { ...prev, mode: info.mode, simSize: info.simSize }
      );
    },
    []
  );

  const roundedDeg = Math.round(displayAngle) % 360;
  const activeBeat = useMemo(
    () => getActiveStoryBeat(displayAngle, storyBeats),
    [displayAngle, storyBeats]
  );
  const activeBeatIdx = storyBeats.findIndex((b) => b.id === activeBeat.id);

  // Polite live announcement ONLY when active beat changes: "{title}: {line}"
  useEffect(() => {
    if (activeBeat.id === lastAnnouncedBeatRef.current) return;
    lastAnnouncedBeatRef.current = activeBeat.id;
    setLiveAnnouncement(`${activeBeat.title}: ${activeBeat.line}`);
  }, [activeBeat]);

  const scrollToBeat = useCallback(
    (beat: PrintStoryBeat) => {
      if (reducedMotion) {
        targetAngleRef.current = beat.targetAngle;
        smoothedAngleRef.current = beat.targetAngle;
        setDisplayAngle(beat.targetAngle);
        const f = storyProgressToFrame(clamp01(beat.targetAngle / 360), activeCountRef.current);
        setDesiredFrameIdx(f);
        return;
      }

      const wrapper = wrapperRef.current;
      const stage = stageRef.current;
      if (!wrapper || !stage) return;

      const wrapperTopDoc = wrapper.getBoundingClientRect().top + window.scrollY;
      const headerTop = parseFloat(window.getComputedStyle(stage).top || "0") || 0;
      const scrollable = Math.max(1, wrapper.offsetHeight - stage.clientHeight);
      const frac = clamp01(beat.targetAngle / 360);
      const destY = Math.round(wrapperTopDoc - headerTop + frac * scrollable);

      window.scrollTo({ top: destY, behavior: "smooth" });
    },
    [reducedMotion]
  );

  const isLightBackdrop = activeBackdrop === "light";
  const stageAriaLabel = formatStoryCanvasAriaLabel(roundedDeg);
  const currentStudioHref = buildStoryStudioHref(activeBeat, activeColourId);

  return (
    <section
      id="know-your-print"
      aria-labelledby="know-your-print-heading"
      className="relative bg-[#0A0A0A] border-b border-white/10 scroll-mt-[var(--header-h)]"
    >
      {/* Accessibility: Skip rotating tee link & polite beat announcements */}
      <a
        href="#after-know-your-print"
        className="sr-only focus:not-sr-only focus:fixed focus:top-[calc(var(--header-h)+8px)] focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-amber-400 focus:text-[#0A0A0A] focus:font-mono focus:text-xs focus:font-bold focus:uppercase focus:rounded-[4px] focus:shadow-lg"
      >
        {STORY_SKIP_LINK_TEXT}
      </a>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Accessibility: Semantic ordered list of all beat captions */}
      <ol className="sr-only" aria-label="360 degree print placement chapters">
        {storyBeats.map((beat) => {
          const zones = resolveBeatZones(beat);
          return (
            <li key={`sr-${beat.id}`}>
              <span>{beat.pill}</span> — <strong>{beat.title}</strong>: {beat.line}
              {zones.length > 0 && (
                <span>
                  {" "}
                  ({zones.map((z) => `Zone ${z.id}: ${z.maxWidthCm} x ${z.maxHeightCm} cm`).join(", ")})
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Outer Scroll Wrapper */}
      <div
        ref={wrapperRef}
        data-testid="print-story-wrapper"
        className={
          reducedMotion
            ? "relative w-full"
            : "relative w-full h-[450vh] md:h-[600vh]"
        }
      >
        {/* Top & bottom transition fades ONLY when a manifest colour uses light backdrop */}
        {isLightBackdrop && !reducedMotion && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-[120px] z-20"
              style={{
                background: "linear-gradient(to bottom, #0A0A0A 0%, rgba(10,10,10,0) 100%)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 inset-x-0 h-[120px] z-20"
              style={{
                background: "linear-gradient(to top, #0A0A0A 0%, rgba(10,10,10,0) 100%)",
              }}
            />
          </>
        )}

        {/* Inner Sticky Studio Stage */}
        <div
          ref={stageRef}
          data-testid="print-story-stage"
          className={
            reducedMotion
              ? "relative w-full py-12 px-4"
              : "sticky top-[var(--header-h)] h-[calc(100svh-var(--header-h))] w-full flex flex-col justify-between overflow-x-clip"
          }
          style={{
            background: isLightBackdrop
              ? "radial-gradient(ellipse 68% 60% at 50% 48%, #EAEAEA 0%, #D9D9D9 52%, #C9C9C9 100%)"
              : "radial-gradient(ellipse at 50% 45%, #1E1E1E 0%, #0F0F0F 55%, #0A0A0A 100%)",
          }}
        >
          {/* Dev-only ?debug=1 Telemetry Badge (Placed in outer stage corner, never on top of the tee) */}
          {isDebugMode && (
            <div
              data-testid="print-story-debug"
              className="pointer-events-none absolute top-3 right-4 z-30 px-2.5 py-1 rounded bg-black/85 border border-amber-400/50 text-[10px] font-mono text-amber-300 tabular-nums"
            >
              FRAME {String(debugStats.frameIdx).padStart(3, "0")}/{activeCountRef.current} · BLOBS{" "}
              {debugStats.loadedBlobs} · LRU {debugStats.decodedLru}/{LRU_MAX_DECODED} ·{" "}
              {debugStats.mode.toUpperCase()} ({debugStats.simSize})
            </div>
          )}

          {/* Main Interactive Viewport Row */}
          <div className="relative flex-1 d19-container flex flex-col md:flex-row items-center justify-center gap-2 md:gap-0 py-2 md:py-4 min-h-0">
            {/* Explicit Square Garment Stage Box (Zero overlays over the tee!) */}
            <div
              role="img"
              aria-label={stageAriaLabel}
              data-testid="print-story-canvas-stage"
              className="relative w-[min(85vw,340px)] sm:w-[min(78vw,390px)] md:w-[min(54svh,480px)] lg:w-[min(66svh,560px)] aspect-square flex items-center justify-center shrink-0"
            >
              {/* Soft spotlight pool + low-opacity amber separation glow behind dark tee */}
              {!isLightBackdrop && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-24"
                  style={{
                    background:
                      "radial-gradient(closest-side at 50% 48%, rgba(255,255,255,0.09) 0%, rgba(251,191,36,0.05) 42%, rgba(15,15,15,0) 92%)",
                  }}
                />
              )}

              {/* Faint floor reflection + soft contact shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[5%] left-1/2 -translate-x-1/2 w-[56%] h-4 rounded-full blur-md"
                style={{
                  background: isLightBackdrop
                    ? "radial-gradient(ellipse at center, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0) 80%)"
                    : "radial-gradient(ellipse at center, rgba(255,255,255,0.10) 0%, rgba(251,191,36,0.06) 35%, rgba(0,0,0,0) 80%)",
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[6.5%] left-1/2 -translate-x-1/2 w-[46%] h-2.5 rounded-full blur-sm"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 80%)",
                }}
              />

              {/* Instant Blurred Placeholder (< 1KB inline WebP) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePlaceholder}
                alt=""
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 w-full h-full object-contain scale-105 blur-md transition-opacity duration-300 motion-reduce:transition-none ${
                  firstFrameReady || posterFallbackActive ? "opacity-0" : "opacity-80"
                }`}
              />

              {/* Static Poster Failsafe after 3000ms if frames cannot load */}
              {posterFallbackActive && !firstFrameReady && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activePosterUrl}
                  alt={stageAriaLabel}
                  data-testid="print-story-poster-fallback"
                  className="relative z-10 w-full h-full object-contain pointer-events-none"
                />
              )}

              {/* WebGL2 Wave Ripple Stage (falls back cleanly to plain 2D canvas) */}
              <RippleStage
                bitmap={activeBitmapState.bitmap}
                sourceSize={sourceSize}
                garmentBBox={garmentBBox}
                reducedMotion={reducedMotion}
                frameIdx={activeBitmapState.idx}
                rippleConfig={DEFAULT_RIPPLE_CONFIG}
                onDrawSuccess={handleDrawSuccess}
                onTelemetry={handleRippleTelemetry}
              />
            </div>

            {/* Alternating Left / Right Captions in side columns (zone chips remain inside caption column only) */}
            <div className="relative w-full md:contents min-h-[154px]">
              {storyBeats.map((beat) => {
                const isActive = beat.id === activeBeat.id;
                const zones = resolveBeatZones(beat);
                const isLeft = beat.side === "left";

                return (
                  <div
                    key={beat.id}
                    data-testid={`story-caption-${beat.id}`}
                    aria-hidden={!isActive}
                    className={`transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
                      isActive
                        ? "opacity-100 translate-y-0 pointer-events-auto z-30"
                        : "opacity-0 translate-y-3 pointer-events-none z-0"
                    } ${
                      "absolute inset-x-0 bottom-0 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:max-w-[280px] " +
                      (isLeft
                        ? "md:left-6 lg:left-10 md:right-auto"
                        : "md:right-6 lg:right-10 md:left-auto")
                    } p-3.5 md:p-5 rounded-[8px] ${
                      isLightBackdrop
                        ? "bg-[#EAEAEA]/95 md:bg-transparent border border-black/10 md:border-transparent"
                        : "bg-[#111111]/95 md:bg-transparent border border-white/10 md:border-transparent"
                    } shadow-lg md:shadow-none`}
                  >
                    <div className="space-y-2.5">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-[4px] font-mono text-[11px] font-bold uppercase tracking-[0.12em] ${
                          isLightBackdrop
                            ? "bg-[#0A0A0A] text-amber-400"
                            : "border border-amber-400/70 bg-amber-400/10 text-amber-400"
                        }`}
                      >
                        {beat.pill}
                      </span>

                      {beat.type === "intro" ? (
                        <h2
                          id="know-your-print-heading"
                          className={`text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none ${
                            isLightBackdrop ? "text-[#0A0A0A]" : "text-white"
                          }`}
                        >
                          {beat.title}
                        </h2>
                      ) : (
                        <h3
                          className={`text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none ${
                            isLightBackdrop ? "text-[#0A0A0A]" : "text-white"
                          }`}
                        >
                          {beat.title}
                        </h3>
                      )}

                      <p
                        className={`text-[16px] leading-snug font-sans ${
                          isLightBackdrop ? "text-[#1F1F1F]" : "text-[#CFCFCF]"
                        }`}
                      >
                        {beat.line}
                      </p>

                      {/* Zone size chips stay strictly inside the caption column */}
                      {zones.length > 0 && beat.type !== "cta" && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {zones.map((z) => (
                            <span
                              key={z.id}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#161616] border border-white/15 text-[#F5F5F5] font-mono text-[11px] font-semibold tabular-nums"
                            >
                              <span className="text-amber-400 font-bold">{z.id}</span>
                              <span>·</span>
                              <span>
                                {z.maxWidthCm} × {z.maxHeightCm} cm
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Recommended print methods on beat 05 Print methods */}
                      {beat.id === "print-methods" && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {STORY_RECOMMENDED_METHODS.map((method) => (
                            <span
                              key={method}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#161616] border border-white/15 text-[#F5F5F5] font-mono text-[11px]"
                            >
                              <Layers className="w-3 h-3 text-amber-400" aria-hidden="true" />
                              <span>{method}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Studio CTA Beat */}
                      {beat.type === "cta" && (
                        <div className="flex flex-wrap items-center gap-2.5 pt-2">
                          <Link
                            href={currentStudioHref}
                            tabIndex={isActive ? 0 : -1}
                            className={buttonClasses({
                              variant: "primary",
                              size: "md",
                              className: "min-h-[44px]",
                            })}
                          >
                            <span>Open Custom Studio</span>
                            <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
                          </Link>
                          <Link
                            href="/shop"
                            tabIndex={isActive ? 0 : -1}
                            className={buttonClasses({
                              variant: "secondary",
                              size: "md",
                              className: "min-h-[44px]",
                            })}
                          >
                            <span>Browse collection</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Controls: Angle Readout + Beat Dots + Scroll Hint + Chapter Chip Rail */}
          <div className="relative z-30 d19-container pb-3 md:pb-5 space-y-2.5">
            <div className="flex items-center justify-center gap-3">
              <span
                data-testid="story-degree-readout"
                className="font-mono text-xs font-bold tabular-nums text-[#F5F5F5] bg-[#161616] border border-white/10 px-2.5 py-1 rounded-[4px]"
              >
                {String(roundedDeg).padStart(3, "0")}°
              </span>

              <div className="flex items-center gap-1.5" aria-hidden="true">
                {storyBeats.map((b) => (
                  <span
                    key={`dot-${b.id}`}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      b.id === activeBeat.id ? "w-5 bg-amber-400" : "w-1.5 bg-white/25"
                    }`}
                  />
                ))}
              </div>

              {!reducedMotion && !hasScrolledHintDismissed && (
                <span
                  data-testid="scroll-hint"
                  className={`inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider ${
                    isLightBackdrop ? "text-[#2B2B2B]" : "text-[#CFCFCF]"
                  }`}
                >
                  <Mouse className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>{STORY_SCROLL_HINT_TEXT}</span>
                </span>
              )}

              {/* Colour swatches ONLY when > 1 colour set exists in frames.json */}
              {FRAMES_MANIFEST.colours.length > 1 && (
                <div className="flex items-center gap-1.5 pl-2" role="group" aria-label="Garment colour">
                  {FRAMES_MANIFEST.colours.map((c) => {
                    const selected = c.id === activeColourEntry.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveColourId(c.id)}
                        aria-label={`View tee in ${c.label}`}
                        aria-pressed={selected}
                        className={`w-6 h-6 rounded-full border-2 ${
                          selected ? "border-amber-400 scale-110" : "border-white/30"
                        }`}
                        style={{ backgroundColor: c.swatchHex }}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Reduced-Motion Manual Scrub Slider + Prev / Next Chapter Buttons */}
            {reducedMotion && (
              <div
                data-testid="reduced-motion-controls"
                className="flex flex-wrap items-center justify-center gap-3 max-w-xl mx-auto p-2.5 rounded-[6px] bg-[#161616] border border-white/10"
              >
                <button
                  type="button"
                  onClick={() => {
                    const prevIdx = Math.max(0, activeBeatIdx - 1);
                    scrollToBeat(storyBeats[prevIdx]);
                  }}
                  disabled={activeBeatIdx <= 0}
                  aria-label="Previous chapter"
                  className="min-h-[44px] px-3 rounded-[4px] bg-amber-400 text-[#0A0A0A] text-xs font-mono font-bold disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>

                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={Math.round(displayAngle)}
                  aria-label="Manual tee rotation angle"
                  onChange={(e) => {
                    const deg = Number(e.target.value);
                    targetAngleRef.current = deg;
                    smoothedAngleRef.current = deg;
                    setDisplayAngle(deg);
                    const f = storyProgressToFrame(clamp01(deg / 360), activeCountRef.current);
                    setDesiredFrameIdx(f);
                  }}
                  className="flex-1 min-w-[140px] accent-amber-400"
                />

                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = Math.min(storyBeats.length - 1, activeBeatIdx + 1);
                    scrollToBeat(storyBeats[nextIdx]);
                  }}
                  disabled={activeBeatIdx >= storyBeats.length - 1}
                  aria-label="Next chapter"
                  className="min-h-[44px] px-3 rounded-[4px] bg-amber-400 text-[#0A0A0A] text-xs font-mono font-bold disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Chapter Chip Rail */}
            <nav
              aria-label="360 degree story chapters"
              className="flex items-center md:justify-center gap-2 overflow-x-auto flex-nowrap pb-1 scrollbar-none"
            >
              {storyBeats.map((beat) => {
                const selected = beat.id === activeBeat.id;
                return (
                  <button
                    key={`chip-${beat.id}`}
                    type="button"
                    data-testid={`story-chip-${beat.id}`}
                    aria-current={selected ? "step" : undefined}
                    onClick={() => scrollToBeat(beat)}
                    className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-[4px] border text-xs font-mono font-bold uppercase tracking-[0.06em] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      selected
                        ? "bg-amber-400 border-amber-400 text-[#0A0A0A]"
                        : "bg-[#161616] border-white/10 text-[#CFCFCF] hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {beat.chipLabel}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* Skip Link Destination */}
      <div id="after-know-your-print" tabIndex={-1} className="sr-only" />
    </section>
  );
}

export default PrintStory360;
