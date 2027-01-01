"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  Layers,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InfoChip } from "@/components/ui/Chip";
import siteConfig from "@/config/site";

export interface HeroSlideData {
  id: string;
  image: string;
  kicker: string;
  headline: string;
  subtitle: string;
  chips?: string[];
  primaryCta: { text: string; href: string };
  secondaryCta?: { text: string; href: string };
}

const DEFAULT_SLIDES: HeroSlideData[] = [
  {
    id: "slide-1",
    image: "/images/hero/hero-1.webp",
    kicker: "CUSTOM STREETWEAR PRINTING",
    headline: "YOUR FIT. YOUR STORY. YOUR DISTRICT.",
    subtitle:
      "Custom printing meets relaxed streetwear cuts. Engineered with dropped shoulders, cotton knits in multiple fabric weights, and precision prints.",
    chips: ["Made to order", "Direct printing"],
    primaryCta: { text: "ENTER CUSTOM STUDIO", href: "/customize" },
    secondaryCta: { text: "EXPLORE LATEST DROPS", href: "/shop" },
  },
  {
    id: "slide-2",
    image: "/images/hero/hero-2.webp",
    kicker: "BESPOKE CRAFTSMANSHIP",
    headline: "ORIGINAL DESIGNS. BESPOKE CRAFT.",
    subtitle:
      "From single custom prints to creator collections. High durability, clean matte finish, and honest streetwear cuts.",
    chips: ["Made to order", "High durability", "Direct printing"],
    primaryCta: { text: "START CUSTOM PRINT", href: "/customize" },
    secondaryCta: { text: "KNOW YOUR PRINT", href: "/#know-your-print" },
  },
  {
    id: "slide-3",
    image: "/images/hero/hero-3.webp",
    kicker: "STREETWEAR SILHOUETTES",
    headline: "STRUCTURED CUTS. BUILT FOR COMFORT.",
    subtitle:
      "Silhouette is everything. Relaxed chest profiles and dropped armholes tailored for modern oversized wear.",
    chips: ["Relaxed fit", "Dropped shoulder", "Pre-shrunk cotton"],
    primaryCta: { text: "SHOP THE DROP", href: "/shop" },
    secondaryCta: { text: "HOW IT WORKS", href: "/#how-it-works" },
  },
  {
    id: "slide-4",
    image: "/images/hero/hero-4.webp",
    kicker: "MULTIPLE FABRIC WEIGHTS",
    headline: "SUBSTANTIAL FABRIC DRAPE.",
    subtitle:
      "Quality cotton knit available in multiple fabric weights with comfortable feel and durable construction designed to keep its shape.",
    chips: ["Multiple fabric weights", "Double-needle seams", "Made to order"],
    primaryCta: { text: "EXPLORE BLANKS", href: "/customize" },
    secondaryCta: { text: "READ FAQ", href: "/#faq" },
  },
];

function getHeroChipIcon(label: string) {
  if (/shipping/i.test(label) || /dispatch/i.test(label)) {
    return <Truck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (/durability|cotton|seam|shrunk/i.test(label)) {
    return <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (/fit|shoulder|cut/i.test(label)) {
    return <Layers className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />;
  }
  return <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />;
}

function normalizeHeroChipText(label: string): string {
  if (/free\s*shipping/i.test(label)) {
    return `Free shipping from ₹${siteConfig.shipping.freeShippingThreshold}`;
  }
  if (/dispatch/i.test(label)) {
    return siteConfig.shipping.dispatchLabel;
  }
  const trimmed = label.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

interface HeroSliderProps {
  slides?: HeroSlideData[];
}

export function HeroSlider({ slides = DEFAULT_SLIDES }: HeroSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  const activeSlides = slides.length > 0 ? slides : DEFAULT_SLIDES;
  const currentSlide = activeSlides[currentIndex] || activeSlides[0];

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
  }, [activeSlides.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  }, [activeSlides.length]);

  // Autoplay (5s) respecting prefers-reduced-motion
  useEffect(() => {
    if (isPaused) return;

    // Check prefers-reduced-motion
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) return;

    const timer = setInterval(() => {
      nextSlide();
    }, 5000);

    return () => clearInterval(timer);
  }, [nextSlide, isPaused]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        prevSlide();
      } else if (e.key === "ArrowRight") {
        nextSlide();
      }
    };

    const node = sliderRef.current;
    if (node) {
      node.addEventListener("keydown", handleKeyDown);
      return () => node.removeEventListener("keydown", handleKeyDown);
    }
  }, [nextSlide, prevSlide]);

  // Touch Swipe Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchStartX - touchEndX;

    if (deltaX > 40) {
      nextSlide();
    } else if (deltaX < -40) {
      prevSlide();
    }
    setTouchStartX(null);
    setIsPaused(false);
  };

  return (
    <section
      ref={sliderRef}
      tabIndex={0}
      aria-label="Streetwear Hero Highlights"
      className="relative w-full h-[calc(100svh-var(--header-h)-var(--bar-h))] min-h-[480px] sm:min-h-[520px] max-h-[900px] bg-[#0A0A0A] overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background Slides with zero CLS */}
      {activeSlides.map((slide, index) => {
        const isActive = index === currentIndex;
        return (
          <div
            key={slide.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${isActive ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
              }`}
            data-store-keep-dark="true"
          >
            <Image
              src={slide.image}
              alt={slide.headline}
              fill
              priority={index === 0}
              sizes="100vw"
              className="object-cover object-center brightness-[0.35] scale-[1.02] transition-transform duration-[6000ms] ease-out"
            />
            {/* Scrim Gradients */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/20" />
            <div className="absolute inset-0 bg-radial-gradient from-transparent via-black/30 to-black/90 pointer-events-none" />
          </div>
        );
      })}

      {/* Foreground Content Scrim Layer */}
      {/* Bottom fade into the active page surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-24 sm:h-28 bg-gradient-to-b from-transparent to-[var(--surface-page)]"
      />

      <div
        data-store-keep-dark="true"
        className="relative z-20 w-full h-full flex flex-col justify-center pb-6 pt-3 sm:pb-8 sm:-translate-y-2 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
      >
        <div className="space-y-3 sm:space-y-4 animate-fade-in">
          <div className="max-w-3xl space-y-2.5 sm:space-y-3.5">
            {/* Kicker Badge (text-only) */}
            <div className="inline-flex items-center px-3 py-1 bg-[#0A0A0A]/75 backdrop-blur-md border border-amber-400/40 text-amber-400 text-[11px] font-mono font-semibold uppercase tracking-[0.08em] rounded-[4px]">
              <span>{currentSlide.kicker}</span>
            </div>

            {/* Headline */}
            <h1 className="text-[clamp(2.5rem,min(7vw,10.5vh),5.5rem)] font-black uppercase tracking-tighter text-[#F5F5F5] leading-[0.94]">
              {currentSlide.headline}
            </h1>

            {/* Subtitle */}
            <p className="text-sm sm:text-base text-[#A3A3A3] font-normal leading-relaxed max-w-[60ch] font-sans">
              {currentSlide.subtitle}
            </p>

            {/* Non-clickable Info Chips reading dynamic config */}
            {currentSlide.chips && currentSlide.chips.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-0.5">
                {currentSlide.chips
                  .filter((chip) =>
                    currentIndex === 0
                      ? !/shipping/i.test(chip) && !/dispatch/i.test(chip)
                      : true
                  )
                  .map((chip, idx) => {
                    const normalized = normalizeHeroChipText(chip);
                    return (
                      <InfoChip key={idx} icon={getHeroChipIcon(normalized)}>
                        {normalized}
                      </InfoChip>
                    );
                  })}
              </div>
            )}
          </div>

          {/* CTA Row aligned horizontally with Carousel Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 lg:pr-16">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link href={currentSlide.primaryCta.href} className="inline-block">
                <Button
                  variant="primary"
                  size="lg"
                  className="h-[52px] sm:h-14 w-full sm:w-auto px-8"
                >
                  <span>{currentSlide.primaryCta.text}</span>
                  <ArrowRight className="w-4 h-4 btn-arrow" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </Link>

              {currentSlide.secondaryCta && (
                <Link href={currentSlide.secondaryCta.href} className="inline-block">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-[52px] sm:h-14 w-full sm:w-auto px-6 bg-[#0A0A0A]/65 backdrop-blur-md"
                  >
                    {currentSlide.secondaryCta.text}
                  </Button>
                </Link>
              )}
            </div>

            {/* Carousel Controls aligned with CTA row */}
            <div className="flex items-center justify-between sm:justify-end gap-4">
              <div className="text-xs font-mono tracking-[0.08em] text-[#A3A3A3] tabular-nums">
                <span className="text-[#F5F5F5]">0{currentIndex + 1}</span> / 0{activeSlides.length}
              </div>

              <div className="hidden sm:flex items-center gap-1.5">
                {activeSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    aria-current={idx === currentIndex ? "true" : undefined}
                    className={`h-1.5 rounded-full transition-all duration-250 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      idx === currentIndex ? "w-8 bg-amber-400" : "w-3 bg-white/25 hover:bg-white/50"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="icon"
                  size="icon"
                  onClick={prevSlide}
                  aria-label="Previous slide"
                  className="bg-[#0A0A0A]/75 backdrop-blur-sm hover:border-amber-400 hover:text-amber-400"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
                </Button>
                <Button
                  type="button"
                  variant="icon"
                  size="icon"
                  onClick={nextSlide}
                  aria-label="Next slide"
                  className="bg-[#0A0A0A]/75 backdrop-blur-sm hover:border-amber-400 hover:text-amber-400"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
