import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export const metadata = {
  title: "About District19 — Men's Heavyweight Streetwear DNA",
  description: "Learn about the District19 philosophy, 240-250 GSM French Terry fabric engineering, DTF printing, No MOQ custom studio, and men's streetwear culture.",
};

export default function AboutPage() {
  return (
    <div className="space-y-16 pb-20">
      {/* Hero Banner */}
      <div className="relative min-h-[50vh] bg-black flex items-center justify-center p-8 sm:p-16 border-b border-[#222]">
        <Image
          src="https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1800&q=85"
          alt="District19 Story"
          fill
          priority
          className="object-cover brightness-[0.35]"
        />
        <div className="relative z-10 max-w-3xl text-center space-y-4">
          <span className="text-xs font-mono font-bold tracking-widest text-amber-400 uppercase">
            Our Manifesto • Men&apos;s Streetwear
          </span>
          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tighter text-white">
            WEAR YOUR IDENTITY.
          </h1>
          <p className="text-sm sm:text-base text-neutral-300 max-w-xl mx-auto font-medium">
            Exclusive Men&apos;s 240–250 GSM French Terry oversized tees, precision DTF graphics, and custom creator studio with No MOQ. Built for the modern man.
          </p>
        </div>
      </div>

      {/* Main Narrative */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="space-y-6 text-neutral-300 leading-relaxed font-sans text-sm sm:text-base">
          <h2 className="text-2xl font-black uppercase tracking-tight text-white">
            ENGINEERED EXCLUSIVELY FOR MEN.
          </h2>
          <p>
            District19 was founded on a pure, uncompromising principle: modern men deserve heavyweight streetwear that doesn&apos;t disintegrate after three washes or lose its boxy silhouette. We engineer garments specifically tuned for male proportions — broad dropped shoulders, structured thick collars, and substantial drape.
          </p>
          <p>
            Every single District19 piece is knitted from genuine <strong>240–250 GSM French Terry</strong> and combed ring-spun cotton. We pair this luxury foundation with industrial-grade <strong>DTF (Direct-to-Film) printing</strong> for hyper-sharp, wash-proof graphics that resist peeling and fading.
          </p>
          <p>
            Whether you are securing our numbered limited drops or engineering your own bespoke piece with <strong>No Minimum Order Quantity (No MOQ)</strong> in our Custom Studio, we deliver across every PIN code in India with express courier speed.
          </p>
        </div>

        {/* 4 Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4">
          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">01 / FABRIC</span>
            <h3 className="text-base font-bold uppercase text-white">240–250 GSM French Terry</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Ultra-dense heavyweight loopback terry cotton providing authentic streetwear heft and zero-shrink drape.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">02 / SILHOUETTE</span>
            <h3 className="text-base font-bold uppercase text-white">Men&apos;s Boxy Fit</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Drop-shoulder architecture engineered specifically for men with a non-sagging 1.25&quot; thick ribbed collar.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">03 / PRINT TECH</span>
            <h3 className="text-base font-bold uppercase text-white">HD DTF Prints</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Industrial Direct-to-Film transfer technology for vivid, flexible, high-resolution graphics that outlast 50+ washes.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">04 / CUSTOM LAB</span>
            <h3 className="text-base font-bold uppercase text-white">No MOQ Studio</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Design your own tee directly on our canvas. Order 1 piece for yourself or 1,000 for your crew with zero MOQ.
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-center gap-4 text-center">
          <Link href="/shop">
            <Button variant="primary" size="lg" className="text-xs tracking-widest px-8">
              SHOP MEN&apos;S OVERSIZED
            </Button>
          </Link>
          <Link href="/customize">
            <Button variant="outline" size="lg" className="text-xs tracking-widest px-8">
              CUSTOM STUDIO (NO MOQ)
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
