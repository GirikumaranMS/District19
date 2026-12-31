"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Truck, Palette, CreditCard, Zap } from "lucide-react";
import { ANNOUNCEMENT_MESSAGES, type AnnouncementMessage } from "@/config/navigation";
import siteConfig from "@/config/site";
import { useAuth } from "@/lib/store/auth-context";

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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings?.enableAnnouncementMarquee === false) {
          setIsEnabled(false);
        }
      })
      .catch(() => undefined);
  }, []);

  if (!isEnabled || ANNOUNCEMENT_MESSAGES.length === 0) {
    return null;
  }

  const threshold = policy?.FREE_SHIPPING_THRESHOLD ?? siteConfig.shipping.freeShippingThreshold;
  const resolvedMessages = ANNOUNCEMENT_MESSAGES.map((m) =>
    m.id === "free-shipping"
      ? { ...m, text: `FREE SHIPPING on orders starting at ₹${threshold}` }
      : m
  );

  const renderTrack = (copyIndex: number) => (
    <div
      key={copyIndex}
      aria-hidden={copyIndex === 1 ? "true" : undefined}
      className="flex items-center shrink-0"
    >
      {resolvedMessages.map((msg) => {
        const content = (
          <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold tracking-[0.06em] uppercase text-[#F5F5F5] whitespace-nowrap leading-none">
            <MessageIcon icon={msg.icon} />
            <span>{msg.text}</span>
          </span>
        );

        return (
          <div key={`${copyIndex}-${msg.id}`} className="inline-flex items-center shrink-0">
            <div className="px-3 sm:px-4">
              {msg.href ? (
                <Link
                  href={msg.href}
                  tabIndex={copyIndex === 1 ? -1 : undefined}
                  className="hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px] py-0.5 transition-colors inline-flex items-center"
                >
                  {content}
                </Link>
              ) : (
                content
              )}
            </div>
            <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      role="region"
      aria-label="Store announcements"
      className="d19-marquee-region w-full h-[var(--bar-h)] bg-[#111111] border-b border-white/10 overflow-hidden flex items-center"
    >
      {prefersReducedMotion ? (
        <div className="d19-container flex items-center gap-4 overflow-x-auto scrollbar-none">
          {renderTrack(0)}
        </div>
      ) : (
        <div className="d19-marquee-track">
          {renderTrack(0)}
          {renderTrack(1)}
        </div>
      )}
    </div>
  );
}
