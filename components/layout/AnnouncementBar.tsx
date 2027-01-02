"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Truck, Palette, CreditCard, Zap, ChevronLeft, ChevronRight } from "lucide-react";
import { ANNOUNCEMENT_MESSAGES, type AnnouncementMessage } from "@/config/navigation";
import siteConfig from "@/config/site";
import { useAuth } from "@/lib/store/auth-context";

const ROTATION_INTERVAL_MS = 4000;

function MessageIcon({ icon }: { icon: AnnouncementMessage["icon"] }) {
  const cls = "w-3.5 h-3.5 text-amber-400 shrink-0";
  switch (icon) {
    case "truck":
      return <Truck className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "palette":
      return <Palette className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "credit-card":
      return <CreditCard className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "zap":
    default:
      return <Zap className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function AnnouncementBar() {
  const { policy } = useAuth();
  const [isEnabled, setIsEnabled] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dbAnnouncements, setDbAnnouncements] = useState<AnnouncementMessage[] | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((res) => (res.ok ? res.json() : {})).catch(() => ({})),
      fetch("/api/cms/announcements").then((res) => (res.ok ? res.json() : {})).catch(() => ({})),
    ]).then(([settingsData, annData]: [any, any]) => {
      if (settingsData?.settings?.enableAnnouncementMarquee === false) {
        setIsEnabled(false);
      }
      if (Array.isArray(annData?.announcements) && annData.announcements.length > 0) {
        setDbAnnouncements(
          annData.announcements.map((a: any) => {
            const lower = String(a.text || "").toLowerCase();
            const icon: AnnouncementMessage["icon"] =
              lower.includes("ship") || lower.includes("free")
                ? "truck"
                : lower.includes("studio") || lower.includes("custom") || lower.includes("design")
                  ? "palette"
                  : lower.includes("upi") || lower.includes("card") || lower.includes("pay")
                    ? "credit-card"
                    : "zap";
            return {
              id: a.id,
              text: String(a.text || ""),
              href: a.link || undefined,
              icon,
            };
          })
        );
      }
    });
  }, []);

  const threshold = policy?.FREE_SHIPPING_THRESHOLD ?? siteConfig.shipping.freeShippingThreshold;
  const sourceList = dbAnnouncements && dbAnnouncements.length > 0 ? dbAnnouncements : ANNOUNCEMENT_MESSAGES;
  const resolvedMessages = sourceList.map((m) =>
    m.id === "free-shipping"
      ? { ...m, text: `FREE SHIPPING on orders starting at ₹${threshold}` }
      : m
  );

  const count = resolvedMessages.length;

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  useEffect(() => {
    if (!isEnabled || count <= 1 || isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isEnabled, count, isPaused, prefersReducedMotion]);

  if (!isEnabled || count === 0) {
    return null;
  }

  const current = resolvedMessages[activeIndex % count];
  const inner = (
    <span className="inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold tracking-[0.06em] uppercase text-[#F5F5F5] whitespace-nowrap leading-none">
      <MessageIcon icon={current.icon} />
      <span className="truncate">{current.text}</span>
    </span>
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    if (count <= 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false);
    if (count <= 1 || touchStartXRef.current === null) return;
    const dx = touchStartXRef.current - e.changedTouches[0].clientX;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 32) return;
    if (dx > 0) goNext();
    else goPrev();
  };

  return (
    <div
      role="region"
      aria-label="Store announcements"
      data-store-keep-dark="true"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="offer-bar-root w-full h-[var(--bar-h)] bg-[#111111] border-b border-white/10 text-[#F5F5F5] flex items-center touch-pan-y select-none"
    >
      <div className="d19-container grid grid-cols-[28px_minmax(0,1fr)_28px] items-center gap-2 max-w-4xl mx-auto">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous announcement"
          className="offer-bar-arrow w-7 h-7 inline-flex items-center justify-center rounded text-neutral-300 hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={2} />
        </button>

        <div
          key={prefersReducedMotion ? "static-offer" : current.id}
          className={`min-w-0 flex items-center justify-center overflow-hidden ${
            prefersReducedMotion ? "" : "motion-safe:animate-fade-in"
          }`}
          aria-live="polite"
        >
          {current.href ? (
            <Link
              href={current.href}
              className="hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px] py-0.5 transition-colors inline-flex items-center max-w-full"
            >
              {inner}
            </Link>
          ) : (
            inner
          )}
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next announcement"
          className="offer-bar-arrow w-7 h-7 inline-flex items-center justify-center rounded text-neutral-300 hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0"
        >
          <ChevronRight className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
