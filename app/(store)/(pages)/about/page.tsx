import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export const metadata = {
  title: "About District19 — Urban Streetwear DNA",
  description: "Learn about the District19 philosophy, heavyweight fabric engineering and street culture.",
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
            Our Manifesto
          </span>
          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tighter text-white">
            BUILT FOR YOUR DISTRICT.
          </h1>
          <p className="text-sm sm:text-base text-neutral-300 max-w-xl mx-auto">
            Everyday essentials with a streetwear mindset — clean silhouettes, bold graphics, and zero fast-fashion shortcuts.
          </p>
        </div>
      </div>

      {/* Main Narrative */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="space-y-6 text-neutral-300 leading-relaxed font-sans text-sm sm:text-base">
          <h2 className="text-2xl font-black uppercase tracking-tight text-white">
            WEAR WHERE YOU COME FROM.
          </h2>
          <p>
            District19 was born from the energy of metropolitan asphalt — late-night subway lines, brutalist architecture, creative subcultures, and the demand for everyday garments that hold their structural integrity without screaming for attention.
          </p>
          <p>
            Too much of contemporary fashion has devolved into razor-thin synthetic blends that lose shape after one wash cycle. We set out with a singular obsession: to engineer the ultimate heavyweight T-shirt using 240+ GSM ring-spun combed cotton, paired with an intentional dropped-shoulder boxy silhouette.
          </p>
        </div>

        {/* 3 Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">01 / DENSITY</span>
            <h3 className="text-base font-bold uppercase text-white">240+ GSM Cotton</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Ultra-dense combed cotton knit that provides a structured, elegant drape and natural wrinkle resistance.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">02 / ARCHITECTURE</span>
            <h3 className="text-base font-bold uppercase text-white">Boxy Dropped Fit</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Engineered chest-to-shoulder ratios with a 1.25&quot; reinforced ribbed neckline that never droops.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">03 / CAPSULES</span>
            <h3 className="text-base font-bold uppercase text-white">Numbered Drops</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Limited run batches with zero restocks once sold out. Authenticity and exclusivity guaranteed.
            </p>
          </div>
        </div>

        <div className="pt-8 text-center">
          <Link href="/shop">
            <Button variant="primary" size="lg" className="text-xs tracking-widest px-8">
              EXPLORE CURRENT DROPS
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
