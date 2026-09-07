"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Sparkles, Zap, Truck, Flame, MessageCircle, ArrowRight } from "lucide-react";

interface AnnouncementItem {
  text: string;
  link: string;
  tag?: string;
  icon?: string;
}

const DEFAULT_OFFERS: AnnouncementItem[] = [
  {
    text: "MEN'S 240–250 GSM LUXURY FRENCH TERRY HEAVYWEIGHT OVERSIZED TEES",
    link: "/category/oversized",
    tag: "PREMIUM",
    icon: "zap",
  },
  {
    text: "BUY 2 FOR ₹2,798 • GET FLAT ₹200 OFF AUTOMATICALLY AT CHECKOUT",
    link: "/shop",
    tag: "OFFER",
    icon: "flame",
  },
  {
    text: "CUSTOM LAB: PRINT YOUR LOGO / GRAPHICS WITH NO MOQ (1 PC OR 1000+ PCS)",
    link: "/customize",
    tag: "CUSTOM",
    icon: "sparkles",
  },
  {
    text: "PAN INDIA EXPRESS SHIPPING • FREE DELIVERY ON ALL ORDERS ABOVE ₹999",
    link: "/shipping-policy",
    tag: "SHIPPING",
    icon: "truck",
  },
  {
    text: "WEAR YOUR IDENTITY • 100% HIGH-DEFINITION DTF PRINTS & ZERO CRACKING",
    link: "/category/graphic-tees",
    tag: "STREETWEAR",
    icon: "zap",
  },
  {
    text: "LIVE ORDER TRACKING & INSTANT SUPPORT DIRECTLY ON WHATSAPP APP",
    link: "/contact",
    tag: "WHATSAPP",
    icon: "whatsapp",
  },
];

export function AnnouncementBar() {
  const [offers, setOffers] = useState<AnnouncementItem[]>(DEFAULT_OFFERS);
  const [isEnabled, setIsEnabled] = useState(true);
  const [marqueeDuration, setMarqueeDuration] = useState(130);

  useEffect(() => {
    // Fetch live settings from database
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          if (data.settings.enableAnnouncementMarquee === false) {
            setIsEnabled(false);
          }
          if (data.settings.marqueeSpeed) {
            setMarqueeDuration(data.settings.marqueeSpeed);
          }
          if (data.settings.marqueeText) {
            setOffers([
              {
                text: data.settings.marqueeText,
                link: "/shop",
                tag: "OFFICIAL",
                icon: "zap",
              },
              ...DEFAULT_OFFERS,
            ]);
          }
        }
      })
      .catch(() => {});
  }, []);

  if (!isEnabled) return null;

  const renderIcon = (iconName?: string) => {
    switch (iconName) {
      case "flame":
        return <Flame className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 animate-pulse" />;
      case "sparkles":
        return <Sparkles className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />;
      case "truck":
        return <Truck className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />;
      case "whatsapp":
        return <MessageCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />;
      default:
        return <Zap className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />;
    }
  };

  const marqueeItems = [...offers, ...offers];

  return (
    <div className="relative w-full overflow-hidden bg-[#0A0A0A] border-b border-[#222222] text-white py-2 select-none group">
      {/* Edge gradient fades */}
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-r from-[#0A0A0A] to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-l from-[#0A0A0A] to-transparent z-10" />

      {/* Infinite scrolling marquee strip */}
      <div
        className="animate-marquee flex items-center gap-6 sm:gap-10"
        style={{ animationDuration: `${marqueeDuration}s` }}
      >
        {marqueeItems.map((item, index) => (
          <Link
            key={`${item.text}-${index}`}
            href={item.link}
            className="flex items-center gap-2 text-[10px] sm:text-[11px] font-mono font-bold tracking-wider sm:tracking-widest uppercase hover:text-amber-400 transition-colors whitespace-nowrap px-2 group/item"
          >
            {renderIcon(item.icon)}

            {item.tag && (
              <span className="px-1.5 py-0.2 bg-white/10 border border-white/15 text-[9px] text-white font-bold rounded-none tracking-normal">
                {item.tag}
              </span>
            )}

            <span className="text-neutral-200 group-hover/item:text-white transition-colors">
              {item.text}
            </span>

            <ArrowRight className="w-3 h-3 text-neutral-500 group-hover/item:text-amber-400 group-hover/item:translate-x-1 transition-all" />

            <span className="text-neutral-600 font-bold ml-4 select-none">•</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
