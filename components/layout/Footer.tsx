"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Mail,
  Palette,
  ShieldCheck,
  Star,
  Truck,
} from "lucide-react";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { FOOTER_COLUMNS } from "@/config/navigation";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { FacebookGlyph, InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
import { InstagramDmLink } from "@/components/ui/InstagramDmProvider";

const PAYMENT_ASSET_META: Record<
  "gpay" | "paytm" | "phonepe" | "upi" | "visa" | "mastercard" | "rupay",
  { src: string; alt: string }
> = {
  gpay: { src: "/assets/payments/gpay.svg", alt: "Google Pay" },
  paytm: { src: "/assets/payments/paytm.svg", alt: "Paytm" },
  phonepe: { src: "/assets/payments/phonepe.svg", alt: "PhonePe" },
  upi: { src: "/assets/payments/upi.svg", alt: "UPI" },
  visa: { src: "/assets/payments/visa.svg", alt: "Visa" },
  mastercard: { src: "/assets/payments/mastercard.svg", alt: "Mastercard" },
  rupay: { src: "/assets/payments/rupay.svg", alt: "RuPay" },
};

export function Footer() {
  const [liveConfig, setLiveConfig] = useState({
    freeShippingThreshold: siteConfig.shipping.freeShippingThreshold,
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          setLiveConfig((prev) => ({
            ...prev,
            freeShippingThreshold:
              typeof data.settings.freeShippingThreshold === "number"
                ? data.settings.freeShippingThreshold
                : prev.freeShippingThreshold,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const enabledPayments = siteConfig.payments.enabledMethods;

  return (
    <footer className="bg-[#070707] border-t border-white/10 text-[#D4D4D4]">
      <div className="d19-container">
        {/* Feature Strip */}
        <div className="border-b border-white/10 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3.5">
              <div className="p-2.5 rounded-[4px] bg-[#141414] border border-white/10 text-[#F5F5F5] shrink-0">
                <Truck className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h5 className="text-xs font-bold uppercase text-[#F5F5F5] tracking-wider">
                  Pan India Shipping
                </h5>
                <p className="text-xs text-[#A3A3A3]">
                  Free delivery on orders starting at ₹{liveConfig.freeShippingThreshold}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="p-2.5 rounded-[4px] bg-[#141414] border border-white/10 text-[#F5F5F5] shrink-0">
                <Palette className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h5 className="text-xs font-bold uppercase text-[#F5F5F5] tracking-wider">
                  Custom Print Studio
                </h5>
                <p className="text-xs text-[#A3A3A3]">Upload your art, pick placement</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="p-2.5 rounded-[4px] bg-[#141414] border border-white/10 text-[#F5F5F5] shrink-0">
                <BadgeCheck className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h5 className="text-xs font-bold uppercase text-[#F5F5F5] tracking-wider">
                  Quality Cotton Knit
                </h5>
                <p className="text-xs text-[#A3A3A3]">Durable streetwear cotton</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="p-2.5 rounded-[4px] bg-[#141414] border border-white/10 text-[#F5F5F5] shrink-0">
                <ShieldCheck className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <h5 className="text-xs font-bold uppercase text-[#F5F5F5] tracking-wider">
                  Secure Checkout
                </h5>
                <p className="text-xs text-[#A3A3A3]">Safe, encrypted payments</p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Footer Columns */}
        <div className="py-12 lg:py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8 lg:gap-10">
            {/* Brand Column */}
            <div className="md:col-span-2 space-y-4">
              <Link
                href="/"
                className="inline-flex items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
              >
                <div className="relative w-11 h-11 rounded-full overflow-hidden border border-white/20 group-hover:border-white transition-colors flex-shrink-0">
                  <Image
                    src={siteConfig.branding.logoPng}
                    alt={`${siteConfig.name} Logo`}
                    fill
                    className="object-cover"
                    sizes="44px"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="text-2xl font-black tracking-tighter text-[#F5F5F5] uppercase leading-none">
                    DISTRICT<span className="text-amber-400">19</span>
                  </span>
                  <span className="text-xs font-mono tracking-wider text-[#A3A3A3] uppercase mt-1">
                    {siteConfig.tagline}
                  </span>
                </div>
              </Link>
              <p className="text-xs sm:text-sm text-[#A3A3A3] leading-relaxed max-w-md">
                {siteConfig.name} is an original graphic streetwear label from {siteConfig.contact.country}. Oversized tees, precision direct prints and dropped-shoulder cuts, plus a Custom Studio to make it yours.
              </p>
              <div className="pt-1">
                <Link
                  href="/feedback"
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-[#141414] border border-white/15 hover:border-[#FBBF24] text-xs font-mono font-bold uppercase tracking-wider text-[#F5F5F5] hover:text-[#FBBF24] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                >
                  <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#FBBF24]" aria-hidden="true" />
                  <span>Feedback &amp; Ratings</span>
                </Link>
              </div>
            </div>

            {/* STREETWEAR Column */}
            <nav aria-label="Streetwear" className="space-y-3">
              <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-[#F5F5F5] leading-4">
                Streetwear
              </h4>
              <ul className="space-y-2.5 text-sm">
                {FOOTER_COLUMNS.streetwear.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded ${
                        link.accent === "amber"
                          ? "text-amber-400 hover:text-amber-300 font-semibold"
                          : link.accent === "red"
                            ? "text-red-400 hover:text-red-300 font-semibold"
                            : "text-[#A3A3A3] hover:text-[#F5F5F5]"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {/* HELP Column */}
            <nav aria-label="Help" className="space-y-3">
              <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-[#F5F5F5] leading-4">
                Help
              </h4>
              <ul className="space-y-2.5 text-sm">
                {FOOTER_COLUMNS.help.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[#A3A3A3] hover:text-[#F5F5F5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {/* KNOW US Column */}
            <nav aria-label="Know Us" className="space-y-3">
              <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-[#F5F5F5] leading-4">
                Know Us
              </h4>
              <ul className="space-y-2.5 text-sm">
                {FOOTER_COLUMNS.knowUs.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[#A3A3A3] hover:text-[#F5F5F5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {/* CONNECT Column (Uniform 44px-high icon+text rows aligned to first link row) */}
            <div>
              <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-[#F5F5F5] leading-4">
                Connect
              </h4>

              <ul className="flex flex-col">
                <li>
                  <a
                    href={siteConfig.social.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${siteConfig.name} on Instagram, opens in a new tab`}
                    className="min-h-[44px] inline-flex items-center gap-2.5 text-sm text-[#F5F5F5] hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
                  >
                    <InstagramGlyph className="w-5 h-5 shrink-0" />
                    <span>{siteConfig.social.instagramHandle}</span>
                  </a>
                </li>

                <li>
                  <InstagramDmLink
                    aria-label={`DM ${siteConfig.name} on Instagram, opens in a new tab`}
                    className="min-h-[44px] inline-flex items-center gap-2.5 text-sm text-[#F5F5F5] hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
                  >
                    <InstagramGlyph className="w-5 h-5 shrink-0" />
                    <span>DM on Instagram</span>
                  </InstagramDmLink>
                </li>

                {siteConfig.social.facebook && (
                  <li>
                    <a
                      href={siteConfig.social.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${siteConfig.name} on Facebook, opens in a new tab`}
                      className="min-h-[44px] inline-flex items-center gap-2.5 text-sm text-[#F5F5F5] hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
                    >
                      <FacebookGlyph className="w-5 h-5 shrink-0" />
                      <span>{siteConfig.social.facebookHandle || siteConfig.name}</span>
                    </a>
                  </li>
                )}

                <li>
                  <div className="min-h-[44px] inline-flex items-center gap-2.5 text-sm text-[#F5F5F5] whitespace-nowrap">
                    <a
                      href={getWhatsAppLink()}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${siteConfig.name} on WhatsApp, opens in a new tab`}
                      className="inline-flex items-center text-[#F5F5F5] hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
                    >
                      <WhatsAppIcon variant="outline" size={20} className="shrink-0" />
                    </a>
                    <a
                      href={`tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`}
                      aria-label={`Call ${siteConfig.name} at ${siteConfig.contact.phoneFormatted}`}
                      className="text-[#F5F5F5] hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px]"
                    >
                      <span>{siteConfig.contact.phoneFormatted}</span>
                    </a>
                  </div>
                </li>

                <li>
                  <a
                    href={`mailto:${siteConfig.contact.email}`}
                    aria-label={`Email ${siteConfig.name} at ${siteConfig.contact.email}`}
                    className="min-h-[44px] inline-flex items-center gap-2.5 text-sm text-[#F5F5F5] hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px] break-all"
                  >
                    <Mail className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{siteConfig.contact.email}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Payment Row (7 digital method tiles, left-aligned cleanly) */}
          <div className="mt-12 pt-8 border-t border-white/10 space-y-3">
            <p className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">
              WE ACCEPT
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {enabledPayments.map((method) => {
                const asset = PAYMENT_ASSET_META[method];
                if (!asset) return null;

                return (
                  <div
                    key={method}
                    className="h-9 min-w-[78px] px-2.5 rounded-[4px] bg-[#F5F5F5] border border-white/15 inline-flex items-center justify-center overflow-hidden"
                  >
                    <Image
                      src={asset.src}
                      alt={asset.alt}
                      width={72}
                      height={20}
                      loading="eager"
                      unoptimized
                      className="h-5 w-auto max-w-[74px] object-contain"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="mt-8 pt-6 pb-16 sm:pb-0 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#A3A3A3] font-mono">
            <p>© {new Date().getFullYear()} {siteConfig.name}. All rights reserved.</p>
            {(siteConfig.legalName || siteConfig.contact.addressLine1 || siteConfig.contact.gstin) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A3A3A3]">
                {siteConfig.legalName && <span>{siteConfig.legalName}</span>}
                {siteConfig.contact.addressLine1 && <span>{siteConfig.contact.addressLine1}</span>}
                {siteConfig.contact.gstin && <span>GSTIN: {siteConfig.contact.gstin}</span>}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
