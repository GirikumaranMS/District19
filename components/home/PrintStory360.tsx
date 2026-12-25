"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import GarmentModelViewer from "@/components/3d/GarmentModelViewer";
import { ArrowRight, ChevronLeft, ChevronRight, Layers, Mouse } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import {
  STORY_RECOMMENDED_METHODS,
  STORY_SCROLL_HINT_TEXT,
  STORY_SKIP_LINK_TEXT,
  buildStoryStudioHref,
  formatStoryCanvasAriaLabel,
  getActiveStoryBeat,
  getStoryBeatsForFit,
  pickLightestColourId,
  resolveBeatZones,
  type PrintStoryBeat,
} from "@/config/print-story";
import rawFramesManifest from "@/public/assets/360/frames/frames.json";
import { clamp01 } from "@/components/home/tee360/frames";


export interface StoryFramesColor {
  id: string;
  label: string;
  swatchHex: string;
  backdrop?: "dark" | "light";
  fit?: "regular" | "oversized";
}

interface StoryFramesManifest {
  colours: StoryFramesColor[];
}

const FRAMES_MANIFEST = rawFramesManifest as StoryFramesManifest;
const LERP_FACTOR = 0.12;

export function PrintStory360() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [activeColourId, setActiveColourId] = useState<string>(() => {
    const oversized = FRAMES_MANIFEST.colours.filter((c) => c.fit === "oversized");
    return pickLightestColourId(oversized.length > 0 ? oversized : FRAMES_MANIFEST.colours);
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [displayAngle, setDisplayAngle] = useState<number>(0);
  const [hasScrolledHintDismissed, setHasScrolledHintDismissed] = useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const targetAngleRef = useRef<number>(0);
  const smoothedAngleRef = useRef<number>(0);
  const kickScrollRafRef = useRef<() => void>(() => {});
  const lastAnnouncedBeatRef = useRef<string>("intro");

  // Detect prefers-reduced-motion.
  useEffect(() => {
    if (typeof window === "undefined") return;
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
  const storyBeats = useMemo(() => getStoryBeatsForFit(activeFit), [activeFit]);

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

              {/* The placement story uses the same oversized GLB as Custom Studio. */}
              <div
                data-testid="print-story-oversized-model"
                className="absolute inset-0 z-20 overflow-hidden pointer-events-none"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[55%] h-5 rounded-full blur-md"
                  style={{
                    background: isLightBackdrop
                      ? "radial-gradient(ellipse, rgba(0,0,0,0.2), transparent 75%)"
                      : "radial-gradient(ellipse, rgba(0,0,0,0.8), transparent 75%)",
                  }}
                />
                <GarmentModelViewer
                  modelUrl="/models/district19-oversized-tee-cc0.glb"
                  // Match the charcoal heavyweight tee used by the lookbook reference.
                  colorHex="#3b3d41"
                  angle={displayAngle}
                  surface={activeBackdrop}
                  interactive={false}
                  showControls={false}
                />
              </div>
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
