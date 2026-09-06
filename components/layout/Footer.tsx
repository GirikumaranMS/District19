import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Truck, RotateCcw, CreditCard } from "lucide-react";

export function Footer() {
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
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">Free Shipping</h5>
              <p className="text-[11px] text-neutral-500">On all orders over ₹999</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">Easy 7-Day Returns</h5>
              <p className="text-[11px] text-neutral-500">Hassle-free doorstep pickup</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">240+ GSM Heavyweight</h5>
              <p className="text-[11px] text-neutral-500">100% Combed ring-spun cotton</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 justify-center md:justify-start">
            <div className="p-2.5 bg-[#141414] border border-[#222] text-white">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold uppercase text-white tracking-wider">Secure Checkout</h5>
              <p className="text-[11px] text-neutral-500">UPI, Cards & NetBanking</p>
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
              District19 is a modern streetwear & lifestyle label. We engineer heavyweight essentials with an urban mentality — clean silhouettes, bold graphics, and effortless boxy comfort.
            </p>
            <div className="pt-2 text-xs font-mono text-neutral-500">
              <span>BENGALURU • MUMBAI • DELHI</span>
            </div>
          </div>

          {/* Shop Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-white">Shop</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/shop?sort=newest" className="hover:text-white transition-colors">New Arrivals</Link>
              </li>
              <li>
                <Link href="/shop?sort=bestseller" className="hover:text-white transition-colors">Best Sellers</Link>
              </li>
              <li>
                <Link href="/category/oversized" className="hover:text-white transition-colors">Oversized Tees</Link>
              </li>
              <li>
                <Link href="/category/graphic-tees" className="hover:text-white transition-colors">Graphic Tees</Link>
              </li>
              <li>
                <Link href="/category/minimal-tees" className="hover:text-white transition-colors">Minimal Tees</Link>
              </li>
              <li>
                <Link href="/category/limited-drops" className="text-red-400 hover:text-red-300 font-bold transition-colors">Limited Drops</Link>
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

          {/* Company & Social */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-white">Company</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">About District19</Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
              </li>
              <li>
                <a href="https://instagram.com" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-white transition-colors">
                  <span>Instagram</span>
                  <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                </a>
              </li>
              <li>
                <a href="https://facebook.com" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-white transition-colors">
                  <span>Facebook</span>
                  <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright & payment icons */}
        <div className="mt-16 pt-8 border-t border-[#1C1C1C] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500 font-mono">
          <p>© {new Date().getFullYear()} DISTRICT19 STREETWEAR. ALL RIGHTS RESERVED.</p>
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
