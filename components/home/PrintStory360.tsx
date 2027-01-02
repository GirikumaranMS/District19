"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import GarmentModelViewer from "@/components/3d/GarmentModelViewer";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { buttonClasses } from "@/components/ui/Button";
import { clamp01 } from "@/components/home/tee360/frames";
import { getWhatsAppLink } from "@/config/site";

const SCROLL_LERP = 0.16;

interface StoryStep {
  id: string;
  title: string;
  description: string;
}

const STORY_STEPS: readonly StoryStep[] = [
  {
    id: "step-1",
    title: "01 | Pick Your Design",
    description: "Choose from our designs or upload your own artwork.",
  },
  {
    id: "step-2",
    title: "02 | Choose Your Colour",
    description: "Find the shade that matches your style.",
  },
  {
    id: "step-3",
    title: "03 | Select Material & Fit",
    description: "Pick your fabric weight and size, from regular to oversized.",
  },
  {
    id: "step-4",
    title: "04 | Choose Print & Placement",
    description: "Print or embroidery, on the front, back or sleeve.",
  },
  {
    id: "step-5",
    title: "05 | Place Your Order",
    description: "Review your design and send us your enquiry.",
  },
];

function getStepIndexForProgress(progress01: number): number {
  const pct = clamp01(progress01) * 100;
  if (pct >= 80) return 4;
  if (pct >= 60) return 3;
  if (pct >= 40) return 2;
  if (pct >= 20) return 1;
  return 0;
}

export function PrintStory360() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const progressTrackRef = useRef<HTMLDivElement>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [scrollProgressPct, setScrollProgressPct] = useState<number>(0);
  const [showScrollHint, setShowScrollHint] = useState<boolean>(true);
  const [displayAngle, setDisplayAngle] = useState<number>(0);

  const targetProgressRef = useRef<number>(0);
  const smoothedProgressRef = useRef<number>(0);
  const lastCommittedAngleRef = useRef<number>(0);
  const lastCommittedPctRef = useRef<number>(0);
  const lastHintVisibleRef = useRef<boolean>(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Scroll-scrubbed vertical-axis turn (only updates React state when scroll progress changes)
  useEffect(() => {
    if (reducedMotion) return;

    let disposed = false;
    let raf = 0;
    let lastTime = 0;

    const tickLerp = (now: number) => {
      raf = 0;
      if (disposed) return;

      const dt = lastTime > 0 ? Math.min(64, Math.max(4, now - lastTime)) : 16.667;
      lastTime = now;

      const alpha = 1 - Math.pow(1 - SCROLL_LERP, Math.min(4, dt / 16.667));
      const targetP = targetProgressRef.current;
      const currP = smoothedProgressRef.current;
      const diffP = targetP - currP;

      const settled = Math.abs(diffP) <= 0.0008;
      const nextP = settled ? targetP : currP + diffP * alpha;
      smoothedProgressRef.current = nextP;

      if (progressFillRef.current) {
        progressFillRef.current.style.width = `${(nextP * 100).toFixed(2)}%`;
      }
      const nextPct = Math.round(nextP * 100);
      if (progressTrackRef.current) {
        progressTrackRef.current.setAttribute("aria-valuenow", String(nextPct));
      }
      if (nextPct !== lastCommittedPctRef.current) {
        lastCommittedPctRef.current = nextPct;
        setScrollProgressPct(nextPct);
      }

      const nextHintVisible = nextP < 0.03;
      if (nextHintVisible !== lastHintVisibleRef.current) {
        lastHintVisibleRef.current = nextHintVisible;
        setShowScrollHint(nextHintVisible);
      }

      const nextAngle = Math.round(nextP * 360);
      if (nextAngle !== lastCommittedAngleRef.current) {
        lastCommittedAngleRef.current = nextAngle;
        setDisplayAngle(nextAngle);
      }

      if (!settled) {
        raf = requestAnimationFrame(tickLerp);
      } else {
        lastTime = 0;
      }
    };

    const kick = () => {
      if (!raf && !disposed) {
        raf = requestAnimationFrame(tickLerp);
      }
    };

    const updateFromScroll = () => {
      const wrapper = wrapperRef.current;
      const stage = stageRef.current;
      if (!wrapper || !stage) return;

      const wrapperRect = wrapper.getBoundingClientRect();
      const stageH = stage.clientHeight || window.innerHeight;
      const headerTop = parseFloat(window.getComputedStyle(stage).top || "0") || 0;

      const scrollable = Math.max(1, wrapperRect.height - stageH);
      const traveled = headerTop - wrapperRect.top;
      targetProgressRef.current = clamp01(traveled / scrollable);
      kick();
    };

    updateFromScroll();
    window.addEventListener("scroll", updateFromScroll, { passive: true });
    window.addEventListener("resize", updateFromScroll, { passive: true });

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", updateFromScroll);
      window.removeEventListener("resize", updateFromScroll);
    };
  }, [reducedMotion]);

  const activeStepIndex = getStepIndexForProgress(scrollProgressPct / 100);

  return (
    <section
      id="know-your-print"
      aria-label="Oversized white tee 360 showcase"
      className="relative w-full scroll-mt-[var(--header-h)]"
    >
      <a
        href="#after-know-your-print"
        className="sr-only focus:not-sr-only focus:fixed focus:top-[calc(var(--header-h)+8px)] focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-amber-400 focus:text-[#0A0A0A] focus:font-mono focus:text-xs focus:font-bold focus:uppercase focus:rounded-[4px] focus:shadow-lg"
      >
        Skip rotating tee
      </a>

      {/* Part 1: Light-Grey Seamless Studio Stage (Only this section) */}
      <div
        ref={wrapperRef}
        data-testid="print-story-wrapper"
        className={
          reducedMotion
            ? "relative w-full py-12"
            : "relative w-full h-[380vh] md:h-[460vh]"
        }
        style={{
          background:
            "radial-gradient(ellipse 75% 65% at 50% 45%, #D8D8D8 0%, #CACACA 55%, #BCBCBC 100%)",
        }}
      >
        <div
          ref={stageRef}
          data-testid="print-story-stage"
          className={
            reducedMotion
              ? "relative w-full flex flex-col items-center justify-center px-4 sm:px-6 overflow-x-clip"
              : "sticky top-[var(--header-h)] min-h-[calc(100svh-var(--header-h))] h-[calc(100svh-var(--header-h))] w-full flex items-center justify-center px-4 sm:px-6 lg:px-8 overflow-x-clip touch-pan-y select-none"
          }
        >
          <div className="w-full max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-[minmax(220px,1fr)_auto_minmax(120px,1fr)] items-center justify-items-center gap-3 md:gap-x-6 lg:gap-x-8 min-w-0">
            {/* Step Caption Overlay: Left column on desktop, directly below tee on mobile */}
            <div
              data-testid="print-story-step-text"
              className="relative z-20 order-2 md:col-start-1 md:row-start-1 md:justify-self-start w-full max-w-[328px] sm:max-w-md md:max-w-[290px] lg:max-w-[360px] text-center md:text-left min-w-0"
              aria-live="polite"
            >
              {(() => {
                const activeStep = STORY_STEPS[activeStepIndex];
                return (
                  <div
                    key={reducedMotion ? "static-step" : activeStep.id}
                    data-testid={`print-story-${activeStep.id}`}
                    className="space-y-2"
                  >
                    <div className="overflow-hidden">
                      <h3
                        className={`text-xl sm:text-3xl lg:text-4xl font-black tracking-tight text-[#0A0A0A] leading-[1.14] ${
                          reducedMotion ? "" : "d19-mask-line"
                        }`}
                      >
                        {activeStep.title}
                      </h3>
                    </div>
                    <div className="overflow-hidden">
                      <p
                        className={`text-sm sm:text-lg lg:text-xl font-medium text-[#1F1F1F] leading-snug ${
                          reducedMotion ? "" : "d19-mask-line-delay"
                        }`}
                      >
                        {activeStep.description}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Center Column: Large White Oversized 3D Tee */}
            <div
              data-testid="print-story-oversized-model"
              className="relative z-10 order-1 md:col-start-2 md:row-start-1 w-[min(68vw,240px)] sm:w-[min(60vw,310px)] md:w-[min(34vw,350px)] lg:w-[min(48svh,460px)] xl:w-[min(56svh,520px)] aspect-square flex items-center justify-center shrink-0"
            >
              {/* Soft Studio Floor Contact Shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[54%] h-5 rounded-full blur-md"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(0,0,0,0.24) 0%, rgba(0,0,0,0.08) 45%, rgba(0,0,0,0) 78%)",
                }}
              />

              <GarmentModelViewer
                modelUrl="/models/district19-oversized-tee-cc0.glb"
                colorHex="#FAF8F4"
                logoTone="dark"
                foldContrast
                restSwayAmplitudeDeg={reducedMotion ? 0 : 2.4}
                angle={displayAngle}
                surface="light"
                interactive={false}
                showControls={false}
              />
            </div>

            {/* Minimal Footer Controls: Thin Progress Line + "SCROLL TO TURN" Hint */}
            <div className="relative z-20 order-3 md:col-start-2 md:row-start-2 flex flex-col items-center">
              {!reducedMotion ? (
                <div className="mt-1 flex flex-col items-center gap-3">
                  <div
                    ref={progressTrackRef}
                    data-testid="turn-progress-track"
                    role="progressbar"
                    aria-label="Tee rotation progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={scrollProgressPct}
                    className="w-40 sm:w-56 h-[2px] rounded-full bg-black/15 overflow-hidden"
                  >
                    <div
                      ref={progressFillRef}
                      data-testid="turn-progress-fill"
                      className="h-full bg-[#111111] origin-left"
                      style={{ width: `${scrollProgressPct}%` }}
                    />
                  </div>

                  <span
                    data-testid="scroll-to-turn-hint"
                    aria-hidden={!showScrollHint}
                    className={`font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#262626] transition-opacity duration-300 ${
                      showScrollHint ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    SCROLL TO TURN
                  </span>
                </div>
              ) : (
                <div
                  data-testid="reduced-motion-controls"
                  className="mt-3 flex items-center gap-2 rounded-full bg-black/10 border border-black/15 p-1"
                >
                  {[
                    { label: "Front", deg: 0 },
                    { label: "Side", deg: 90 },
                    { label: "Back", deg: 180 },
                  ].map((view) => {
                    const active = Math.abs((Math.round(displayAngle) % 360) - view.deg) < 5;
                    return (
                      <button
                        key={view.label}
                        type="button"
                        onClick={() => {
                          smoothedProgressRef.current = view.deg / 360;
                          targetProgressRef.current = view.deg / 360;
                          setScrollProgressPct(Math.round((view.deg / 360) * 100));
                          setDisplayAngle(view.deg);
                        }}
                        className={`min-h-[40px] px-4 rounded-full font-mono text-xs font-bold uppercase tracking-wider transition-colors ${
                          active
                            ? "bg-[#111111] text-white"
                            : "text-[#262626] hover:bg-black/10"
                        }`}
                      >
                        {view.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Spacer so centered 3D Tee stays dead-center on desktop */}
            <div className="hidden md:block md:col-start-3 md:row-start-1" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Part 2: Post-Turn Unpinned Section */}
      <div
        id="after-know-your-print"
        data-testid="print-story-cta-section"
        className="w-full bg-[#0A0A0A] border-y border-white/10 py-14 sm:py-20"
      >
        <div className="d19-container text-center max-w-2xl mx-auto space-y-5">
          <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
            MAKE THE BLANK YOURS
          </h2>
          <p className="text-sm sm:text-base text-[#CFCFCF] leading-relaxed font-sans">
            Heavyweight dropped-shoulder boxy fit built for crisp prints and lasting drape. Start a 1-of-1 piece in Custom Studio or message us directly for team and event runs.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/customize?garment=oversized-tee&colour=white"
              className={buttonClasses({
                variant: "primary",
                size: "lg",
                className: "min-h-[46px]",
              })}
            >
              <span>Design your tee</span>
              <ArrowRight className="w-4 h-4 btn-arrow" aria-hidden="true" />
            </Link>
            <a
              href={getWhatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({
                variant: "secondary",
                size: "lg",
                className: "min-h-[46px]",
              })}
            >
              <WhatsAppIcon variant="outline" size={18} />
              <span>Bulk orders</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PrintStory360;
