import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface HeroSectionProps {
  data?: {
    title?: string | null;
    subtitle?: string | null;
    content?: string | null;
    imageUrl?: string | null;
    linkUrl?: string | null;
  } | null;
}

export function HeroSection({ data }: HeroSectionProps) {
  const headline = data?.title || "WEAR YOUR IDENTITY.";
  const subtitle = data?.subtitle || "MEN'S OVERSIZED STREETWEAR";
  const bodyText =
    data?.content ||
    "Engineered exclusively for men. 240–250 GSM French Terry heavyweight cotton, high-definition DTF printing, oversized boxy cuts, and custom designs with No MOQ. Fast PAN India shipping.";
  const heroImage =
    data?.imageUrl ||
    "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1800&auto=format&fit=crop&q=85";

  return (
    <section className="relative min-h-[85vh] sm:min-h-[90vh] w-full flex items-center justify-center overflow-hidden bg-black">
      {/* Hero Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src={heroImage}
          alt="District19 Men's Streetwear Hero"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center brightness-[0.40] scale-105 transition-transform duration-1000 ease-out"
        />
        {/* Editorial Vignette Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
        <div className="absolute inset-0 bg-radial-gradient from-transparent via-black/20 to-black/80" />
      </div>

      {/* Hero Foreground Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 pt-12 pb-20 animate-fade-in">
        {/* Brand Kicker Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#141414]/90 backdrop-blur-md border border-[#333333] text-neutral-300 text-xs font-mono font-bold tracking-widest uppercase">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>{subtitle} • 240–250 GSM FRENCH TERRY</span>
        </div>

        {/* Massive Brand Headline */}
        <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tighter uppercase text-white leading-[0.95]">
          {headline}
        </h1>

        {/* Narrative Subtext */}
        <p className="max-w-2xl mx-auto text-sm sm:text-base md:text-lg text-neutral-300 font-normal leading-relaxed">
          {bodyText}
        </p>

        {/* Call to Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link href="/shop" className="w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              className="w-full sm:w-auto flex items-center justify-center gap-2 text-xs sm:text-sm tracking-widest px-8"
            >
              <span>SHOP MEN&apos;S OVERSIZED</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>

          <Link href="/customize" className="w-full sm:w-auto">
            <Button
              variant="outline"
              size="lg"
              className="w-full sm:w-auto text-xs sm:text-sm tracking-widest px-8 bg-black/40 backdrop-blur-sm border-white hover:bg-white hover:text-black"
            >
              CUSTOMIZE (NO MOQ)
            </Button>
          </Link>
        </div>

        {/* Bottom Feature Specs */}
        <div className="pt-12 grid grid-cols-3 max-w-xl mx-auto border-t border-white/10 text-center text-[10px] sm:text-xs font-mono uppercase tracking-widest text-neutral-400">
          <div>240–250 GSM TERRY</div>
          <div className="border-x border-white/10">DTF PRINTS • NO MOQ</div>
          <div>PAN INDIA SHIPPING</div>
        </div>
      </div>
    </section>
  );
}
