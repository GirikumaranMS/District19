import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import siteConfig from "@/config/site";

export const metadata = {
  title: "About",
  description: "Learn about the District19 philosophy, quality cotton apparel engineering, precision printing, and streetwear culture.",
};

export default function AboutPage() {
  return (
    <div className="space-y-16 pb-20">
      {/* Hero Banner */}
      <div className="relative min-h-[50vh] bg-black flex items-center justify-center p-8 sm:p-16 border-b border-[#222]">
        <Image
          src="https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1800&q=85"
          alt="District19 Story"
          fill
          priority
          className="object-cover brightness-[0.35]"
        />
        <div className="relative z-10 max-w-3xl text-center space-y-4">
          <span className="text-xs font-mono font-bold tracking-widest text-amber-400 uppercase">
            Our Manifesto • Streetwear
          </span>
          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tighter text-white">
            WEAR YOUR IDENTITY.
          </h1>
          <p className="text-sm sm:text-base text-neutral-300 max-w-xl mx-auto font-medium">
            Relaxed streetwear tees, precision direct graphics, and custom made-to-order creator studio.
          </p>
        </div>
      </div>

      {/* Main Narrative */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="space-y-6 text-neutral-300 leading-relaxed font-sans text-sm sm:text-base">
          <h2 className="text-2xl font-black uppercase tracking-tight text-white">
            ENGINEERED STREETWEAR.
          </h2>
          <p>
            District19 was founded on an uncompromising principle: modern streetwear enthusiasts deserve clothing that doesn&apos;t disintegrate after a few washes or lose its boxy silhouette. We engineer garments specifically tuned with dropped shoulders, structured thick collars, and comfortable drape.
          </p>
          <p>
            Every single District19 piece is crafted from quality cotton knits, available across multiple fabric weights (GSM) in our Custom Studio. We pair this foundation with precision direct printing for sharp, durable graphics that hold their edge.
          </p>
          <p>
            Whether you are securing our ready-made graphic drops or designing your own custom piece in our Custom Studio, we deliver across India with {siteConfig.shipping.dispatchLabel.toLowerCase()}.
          </p>
        </div>

        {/* 4 Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4">
          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">01 / FABRIC</span>
            <h3 className="text-base font-bold uppercase text-white">Multiple GSM Weights</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Choose from light everyday jersey to denser structured cotton knits and fleece across tees, hoodies, and sweatshirts.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">02 / SILHOUETTE</span>
            <h3 className="text-base font-bold uppercase text-white">Boxy Fit</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Drop-shoulder architecture engineered with a non-sagging ribbed collar.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">03 / PRINT TECH</span>
            <h3 className="text-base font-bold uppercase text-white">Precision Prints</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Precision direct transfer technology for vivid, flexible graphics that withstand repeated washing.
            </p>
          </div>

          <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-3">
            <span className="text-xs font-mono font-bold text-amber-400">04 / CUSTOM LAB</span>
            <h3 className="text-base font-bold uppercase text-white">Custom Studio</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Design your own tee directly on our canvas with your custom graphics and preferred placements.
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-center gap-4 text-center">
          <Link href="/shop">
            <Button variant="primary" size="lg" className="text-xs tracking-widest px-8">
              SHOP STREETWEAR
            </Button>
          </Link>
          <Link href="/customize">
            <Button variant="outline" size="lg" className="text-xs tracking-widest px-8">
              CUSTOM STUDIO
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
