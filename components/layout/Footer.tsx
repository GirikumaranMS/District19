"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Truck, RotateCcw, CreditCard } from "lucide-react";

export function Footer() {
  const [socials, setSocials] = useState({
    instagramUrl: "https://instagram.com/district19.in",
    facebookUrl: "https://facebook.com/district19streetwear",
    youtubeUrl: "https://youtube.com/@district19streetwear",
    discordUrl: "https://discord.gg/district19",
    twitterUrl: "https://x.com/district19in",
    freeShippingThreshold: 999,
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          setSocials((prev) => ({
            ...prev,
            ...data.settings,
          }));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <footer className="bg-[#070707] border-t border-[#1C1C1C] text-neutral-400">
      {/* Brand Value Props Strip */}
      <div className="border-b border-[#1A1A1A] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">PAN India Shipping</h5>
              <p className="text-[11px] text-neutral-500">Free delivery on orders over ₹{socials.freeShippingThreshold}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">Custom Print (No MOQ)</h5>
              <p className="text-[11px] text-neutral-500">Order 1 pc or 1,000+ pcs</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">240–250 GSM French Terry</h5>
              <p className="text-[11px] text-neutral-500">Men&apos;s luxury heavyweight knit</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">Secure Checkout</h5>
              <p className="text-[11px] text-neutral-500">UPI, Cards, NetBanking & COD</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
          {/* Brand Manifesto Col */}
          <div className="col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <div className="relative w-12 h-12 rounded-full overflow-hidden border border-neutral-700 group-hover:border-white transition-colors flex-shrink-0">
                <Image
                  src="/images/logo.png"
                  alt="District19 Logo"
                  fill
                  className="object-cover"
                  sizes="50px"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-black tracking-tighter text-white uppercase">
                  DISTRICT<span className="text-neutral-400">19</span>
                </span>
                <span className="text-[9px] font-mono tracking-widest text-neutral-400 uppercase">
                  WEAR YOUR IDENTITY
                </span>
              </div>
            </Link>
            <p className="text-xs text-neutral-400 leading-relaxed max-w-sm">
              District19 is an exclusive men&apos;s streetwear label. We engineer 240–250 GSM French Terry oversized tees with high-definition DTF prints, drop-shoulder structure, and on-demand custom designs with zero minimum order quantity (No MOQ).
            </p>
            <div className="pt-2 text-xs font-mono text-neutral-500">
              <span>BENGALURU • MUMBAI • DELHI • PAN INDIA</span>
            </div>
          </div>

          {/* Shop Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-white">Men&apos;s Streetwear</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/shop?sort=newest" className="hover:text-white transition-colors">New Drops</Link>
              </li>
              <li>
                <Link href="/category/oversized" className="hover:text-white transition-colors">Men&apos;s Oversized</Link>
              </li>
              <li>
                <Link href="/category/graphic-tees" className="hover:text-white transition-colors">DTF Graphic Tees</Link>
              </li>
              <li>
                <Link href="/customize" className="text-amber-400 hover:text-amber-300 font-bold transition-colors">Custom Lab (No MOQ)</Link>
              </li>
              <li>
                <Link href="/category/limited-drops" className="text-red-400 hover:text-red-300 font-bold transition-colors">Numbered Drops</Link>
              </li>
            </ul>
          </div>

          {/* Help & Customer Service */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-white">Help</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/account/orders" className="hover:text-white transition-colors">Track Your Order</Link>
              </li>
              <li>
                <Link href="/size-guide" className="hover:text-white transition-colors">Size Guide & Chart</Link>
              </li>
              <li>
                <Link href="/shipping-policy" className="hover:text-white transition-colors">Shipping Information</Link>
              </li>
              <li>
                <Link href="/returns-policy" className="hover:text-white transition-colors">Returns & Exchanges</Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-white transition-colors">FAQs</Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">Contact District Care</Link>
              </li>
            </ul>
          </div>

          {/* Company & Social Channels */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-white">Social & Community</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">About District19</Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
              </li>
              <li>
                <a href={socials.instagramUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-white transition-colors">
                  <span>Instagram</span>
                  <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                </a>
              </li>
              <li>
                <a href={socials.facebookUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-white transition-colors">
                  <span>Facebook</span>
                  <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                </a>
              </li>
              <li>
                <a href={socials.discordUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-white transition-colors">
                  <span>Discord VIP</span>
                  <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright & payment icons */}
        <div className="mt-16 pt-8 border-t border-[#1C1C1C] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500 font-mono">
          <p>© {new Date().getFullYear()} DISTRICT19 . ALL RIGHTS RESERVED.</p>
          <div className="flex items-center gap-4 text-neutral-400">
            <span className="px-2 py-0.5 bg-[#141414] border border-[#222]">UPI</span>
            <span className="px-2 py-0.5 bg-[#141414] border border-[#222]">VISA</span>
            <span className="px-2 py-0.5 bg-[#141414] border border-[#222]">MASTERCARD</span>
            <span className="px-2 py-0.5 bg-[#141414] border border-[#222]">RUPAY</span>
            <span className="px-2 py-0.5 bg-[#141414] border border-[#222]">NETBANKING</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
