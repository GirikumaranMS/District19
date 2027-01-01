import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Instagram } from "lucide-react";
import siteConfig from "@/config/site";
import { LOOKBOOK, type LookbookShot } from "@/config/lookbook";
import { Reveal } from "@/components/ui/Reveal";
import { buttonClasses } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { staggerDelay } from "@/lib/motion";

/**
 * "Made in the District" Studio Series lookbook:
 * - Desktop (>=1024px): 12-column proportion (via 24-track CSS grid, 16px gap):
 *   Tile 01: 5/12 cols × 2 rows; Tiles 02 & 03: 3.5/12 cols each; Tile 04: 7/12 cols.
 * - Tablet (768–1023px): 2-column grid.
 * - Mobile (<768px): horizontal scroll-snap cards.
 */
const TILE_SPAN: Record<LookbookShot["layout"], string> = {
  hero: "w-[84vw] shrink-0 snap-start aspect-[4/5] md:w-auto md:col-span-2 md:aspect-[16/10] lg:[grid-column:span_10/span_10] lg:row-span-2 lg:aspect-auto lg:h-full",
  square:
    "w-[84vw] shrink-0 snap-start aspect-[4/5] md:w-auto md:col-span-1 md:aspect-square lg:[grid-column:span_7/span_7]",
  wide: "w-[84vw] shrink-0 snap-start aspect-[4/5] md:w-auto md:col-span-2 md:aspect-[2/1] lg:[grid-column:span_14/span_14]",
};

const TILE_SIZES: Record<LookbookShot["layout"], string> = {
  hero: "(min-width: 1024px) 42vw, (min-width: 768px) 100vw, 84vw",
  square: "(min-width: 1024px) 30vw, (min-width: 768px) 50vw, 84vw",
  wide: "(min-width: 1024px) 58vw, (min-width: 768px) 100vw, 84vw",
};

function LookbookArtworkOverlay({ shotId }: { shotId: string }) {
  if (shotId === "back-crest") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[27%] -translate-x-1/2 w-[23%] aspect-square opacity-95"
      >
        <Image
          src="/images/logo-transparent.png"
          alt=""
          fill
          unoptimized
          sizes="160px"
          className="object-contain"
        />
      </div>
    );
  }

  if (shotId === "type-bone") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[31%] -translate-x-1/2 w-[28%]"
      >
        <svg viewBox="0 0 220 155" className="w-full h-auto" role="presentation">
          <text
            x="110"
            y="26"
            textAnchor="middle"
            fill="#141414"
            fontSize="24"
            fontWeight="900"
            letterSpacing="4"
            fontFamily="Arial Black, system-ui, sans-serif"
          >
            DISTRICT
          </text>
          <line x1="22" y1="36" x2="198" y2="36" stroke="#141414" strokeWidth="2" opacity="0.8" />
          <text
            x="110"
            y="108"
            textAnchor="middle"
            fill="#141414"
            fontSize="78"
            fontWeight="900"
            letterSpacing="-2"
            fontFamily="Arial Black, system-ui, sans-serif"
          >
            19
          </text>
          <line x1="22" y1="120" x2="198" y2="120" stroke="#141414" strokeWidth="1.5" opacity="0.7" />
          <text
            x="110"
            y="138"
            textAnchor="middle"
            fill="#141414"
            fontSize="9"
            fontWeight="700"
            letterSpacing="1.6"
            fontFamily="monospace"
          >
            YOUR FIT. YOUR STORY.
          </text>
        </svg>
      </div>
    );
  }

  if (shotId === "amber-front") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[30%] -translate-x-1/2 w-[27%]"
      >
        <svg viewBox="0 0 220 165" className="w-full h-auto" role="presentation">
          <text
            x="110"
            y="42"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="38"
            fontWeight="900"
            letterSpacing="2"
            fontFamily="Arial Black, system-ui, sans-serif"
          >
            WEAR
          </text>
          <text
            x="110"
            y="84"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="40"
            fontWeight="900"
            letterSpacing="2"
            fontFamily="Arial Black, system-ui, sans-serif"
          >
            YOUR
          </text>
          <text
            x="110"
            y="120"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="26"
            fontWeight="900"
            letterSpacing="2.4"
            fontFamily="Arial Black, system-ui, sans-serif"
          >
            IDENTITY
          </text>
          <line x1="22" y1="130" x2="198" y2="130" stroke="#FBBF24" strokeWidth="2" opacity="0.85" />
          <text
            x="110"
            y="148"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="9"
            fontWeight="700"
            letterSpacing="1.8"
            fontFamily="monospace"
          >
            DISTRICT19 / STUDIO
          </text>
        </svg>
      </div>
    );
  }

  if (shotId === "pick-your-colour") {
    return (
      <>
        {[20.26, 53.57, 86.88].map((leftPct) => (
          <div
            key={leftPct}
            aria-hidden="true"
            style={{ left: `${leftPct}%` }}
            className="pointer-events-none absolute top-[38.75%] -translate-x-1/2 -translate-y-1/2 w-[4.4%] aspect-square opacity-95"
          >
            <Image
              src="/images/logo-transparent.png"
              alt=""
              fill
              unoptimized
              sizes="48px"
              className="object-contain"
            />
          </div>
        ))}
      </>
    );
  }

  return null;
}

function LookbookTile({ shot, index }: { shot: LookbookShot; index: number }) {
  const big = shot.layout !== "square";
  const isWide = shot.layout === "wide";

  return (
    <Reveal delay={staggerDelay(index, 60, 4)} className={TILE_SPAN[shot.layout]}>
      <article
        data-store-keep-dark="true"
        className="group relative h-full min-h-[260px] overflow-hidden rounded-[8px] border border-white/10 bg-[#111111] transition-all duration-300 ease-out hover:border-[#FBBF24] motion-safe:hover:scale-[1.02] focus-within:ring-2 focus-within:ring-[#FBBF24] focus-within:ring-offset-2 focus-within:ring-offset-[#0A0A0A]"
      >
        {/* Blank Oversized Boxy Tee + Separate Overlay Layer inside 8% padded stage */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 50% 42%, rgba(255,255,255,0.06) 0%, rgba(17,17,17,0) 75%)",
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center p-[6%] pb-[22%] md:p-[8%] md:pb-[20%]">
          <div
            className={`relative ${
              isWide
                ? "w-full h-auto md:w-auto md:h-full aspect-[1600/760]"
                : shot.layout === "hero"
                  ? "w-full h-auto aspect-square"
                  : "w-full h-auto md:w-auto md:h-full aspect-square"
            }`}
          >
            <Image
              src={shot.image}
              alt={shot.alt}
              fill
              unoptimized
              sizes={TILE_SIZES[shot.layout]}
              className="object-contain"
            />
            <LookbookArtworkOverlay shotId={shot.id} />
          </div>
        </div>

        {/* Bottom Caption Gradient Bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5"
          style={{
            background: "linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,0) 100%)",
          }}
        />

        {/* Stretched link over card */}
        <div className={`relative z-10 flex h-full flex-col justify-end ${big ? "p-5 sm:p-6" : "p-4"}`}>
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FBBF24] tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>

            <h3
              className={`font-black uppercase leading-none tracking-tight text-[#F5F5F5] ${
                big ? "text-xl sm:text-2xl" : "text-base sm:text-lg"
              }`}
            >
              <Link
                href={shot.href}
                className="after:content-[''] after:absolute after:inset-0 focus:outline-none"
              >
                {shot.title}
              </Link>
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <p className="text-xs sm:text-sm text-[#D4D4D4]">{shot.caption}</p>

              <span className="lookbook-card-cta inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#FBBF24]">
                <span>{shot.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </span>
            </div>

            {shot.swatches && shot.swatches.length > 0 && (
              <div className="relative z-20 flex flex-wrap items-center gap-2 pt-1.5">
                {shot.swatches.map((swatch) => (
                  <Link
                    key={swatch.label}
                    href={swatch.href}
                    aria-label={`Customize in ${swatch.label}`}
                    title={`Customize in ${swatch.label}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#0A0A0A]/85 border border-white/20 hover:border-[#FBBF24] text-[11px] font-mono text-[#F5F5F5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                  >
                    <span
                      aria-hidden="true"
                      className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span>{swatch.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    </Reveal>
  );
}

export function Lookbook({ shots = LOOKBOOK }: { shots?: LookbookShot[] }) {
  if (shots.length === 0) return null;
  const { instagram, instagramHandle } = siteConfig.social;

  return (
    <section
      id="lookbook"
      aria-labelledby="lookbook-heading"
      className="border-t border-white/10 bg-[#0A0A0A] py-16 sm:py-20 scroll-mt-[calc(var(--header-h)+4rem)]"
    >
      <div className="d19-container space-y-8">
        <Reveal>
          <SectionHeader
            eyebrow="LOOKBOOK · STUDIO SERIES"
            title="MADE IN THE DISTRICT"
            titleId="lookbook-heading"
            subtitle="Studio renders on our oversized boxy tee blank, available in 180-280 GSM. Select any look to customize it."
          />
        </Reveal>

        {/* Mobile carousel -> Tablet 2-col -> Desktop 12-col bento (5x2, 3.5, 3.5, 7) with 16px gap */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 md:gap-4 lg:grid-cols-[repeat(24,minmax(0,1fr))]">
          {shots.map((shot, i) => (
            <LookbookTile key={shot.id} shot={shot} index={i} />
          ))}
        </div>

        {/* Closing CTA Band */}
        <Reveal delay={180}>
          <div className="rounded-[8px] border border-[#FBBF24]/25 bg-[#111111] px-5 py-5 sm:px-7 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#F5F5F5]">
                Your art. Our blank.
              </h3>
              <p className="text-sm text-[#A3A3A3] font-sans">
                Upload your artwork, pick a colour and placement, and preview it live before ordering.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <Link
                href="/customize"
                className={buttonClasses({ variant: "primary", size: "md" })}
              >
                <span>Launch Custom Studio</span>
                <ArrowRight className="w-4 h-4 btn-arrow" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <a
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold uppercase tracking-[0.06em] text-[#D4D4D4] hover:text-[#FBBF24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded-[4px] py-2"
              >
                <Instagram className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{instagramHandle}</span>
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
