"use client";

import React, { useEffect, useRef, useState } from "react";
import siteConfig, { getInstagramDmLink } from "@/config/site";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";

export function WhatsAppWidget() {
  const { isOpen: isCartOpen } = useCart();
  const { isAuthModalOpen } = useAuth();
  const [isEnabled, setIsEnabled] = useState(true);
  const [isVisibleOnScroll, setIsVisibleOnScroll] = useState(true);
  const lastScrollYRef = useRef(0);

  // Hide while scrolling down or near footer bottom; show on scroll up or top
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    let rafId = 0;

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const currentY = window.scrollY;
        const delta = currentY - lastScrollYRef.current;
        const nearFooterBottom =
          window.innerHeight + currentY >= document.documentElement.scrollHeight - 260;

        if (nearFooterBottom) {
          setIsVisibleOnScroll(false);
        } else if (currentY <= 80) {
          setIsVisibleOnScroll(true);
        } else if (delta > 6) {
          setIsVisibleOnScroll(false);
        } else if (delta < -6) {
          setIsVisibleOnScroll(true);
        }

        lastScrollYRef.current = currentY;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Load live configured WhatsApp settings from database if set
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings && data.settings.enableWhatsAppWidget === false) {
          setIsEnabled(false);
        }
      })
      .catch(() => {});
  }, []);

  if (!isEnabled || isCartOpen || isAuthModalOpen) return null;

  const waHref = siteConfig.contact.whatsappLink;
  const igDmHref = getInstagramDmLink();
  const shouldHide = !isVisibleOnScroll;

  return (
    <div
      data-testid="whatsapp-floating"
      data-visible={(!shouldHide).toString()}
      className={`fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col items-center gap-2.5 transition-[transform,opacity] duration-250 ease-out motion-reduce:transition-none ${
        shouldHide ? "translate-y-4 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
      }`}
    >
      <a
        href={igDmHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="DM us on Instagram"
        title="DM us on Instagram"
        className="w-[52px] h-[52px] md:w-14 md:h-14 rounded-full bg-gradient-to-br from-[#F9CE34] via-[#EE2A7B] to-[#6228D7] text-white shadow-lg shadow-black/50 inline-flex items-center justify-center transition-transform duration-200 ease-out hover:scale-105 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A]"
      >
        <InstagramGlyph className="w-6 h-6" />
      </a>
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        title="Chat with us on WhatsApp"
        className="w-[52px] h-[52px] md:w-14 md:h-14 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white shadow-lg shadow-black/50 inline-flex items-center justify-center transition-transform duration-200 ease-out hover:scale-105 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A]"
      >
        <WhatsAppIcon variant="solid" size={28} />
      </a>
    </div>
  );
}
