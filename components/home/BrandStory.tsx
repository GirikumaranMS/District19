import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface BrandStoryProps {
  data?: {
    title?: string | null;
    subtitle?: string | null;
    content?: string | null;
    imageUrl?: string | null;
  } | null;
}

export function BrandStory({ data }: BrandStoryProps) {
  const title = data?.title || "WEAR YOUR IDENTITY.";
  const subtitle = data?.subtitle || "MEN'S STREETWEAR PHILOSOPHY";
  const content =
    data?.content ||
    "District19 is dedicated exclusively to men's streetwear culture. We engineer heavyweight oversized tees crafted from premium 240–250 GSM French Terry fabric with ultra-dense structure, drop-shoulder drape, and high-definition DTF (Direct-to-Film) graphics. Whether choosing from our numbered limited drops or designing custom tees with zero minimum order quantity (No MOQ), your clothes speak your identity.";
  const imageUrl =
    data?.imageUrl ||
    "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=1200&auto=format&fit=crop&q=85";

  return (
    <section className="py-20 sm:py-32 bg-[#090909] border-t border-[#1C1C1C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Editorial Image Side (6 cols) */}
          <div className="lg:col-span-6 relative">
            <div className="relative aspect-[4/5] w-full bg-[#141414] border border-[#262626] overflow-hidden">
              <Image
                src={imageUrl}
                alt="District19 Men's Streetwear Identity"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover brightness-90"
              />
            </div>
            {/* Asymmetric Overlay Box */}
            <div className="hidden sm:block absolute -bottom-6 -right-6 p-6 bg-[#161616] border border-[#2a2a2a] max-w-xs shadow-2xl">
              <span className="block text-[10px] font-mono font-bold tracking-widest text-neutral-400 uppercase">
                DISTRICT LAB
              </span>
              <p className="text-xs text-neutral-200 mt-1 font-bold uppercase">
                240–250 GSM French Terry • DTF Transfers • PAN India Express
              </p>
            </div>
          </div>

          {/* Text Content Side (6 cols) */}
          <div className="lg:col-span-6 space-y-6">
            <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
              {subtitle}
            </span>

            <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight">
              {title}
            </h2>

            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed font-sans">
              {content}
            </p>

            <div className="space-y-3 pt-2 text-xs font-mono text-neutral-400">
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 bg-white rounded-full" />
                <span>240–250 GSM French Terry Knit — Dense Structured Drape</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 bg-white rounded-full" />
                <span>High-Definition DTF Printing & Tactile 3D Puff Inks</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 bg-white rounded-full" />
                <span>Custom Team & Brand Designs with Zero Minimum (No MOQ)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-2 h-2 bg-white rounded-full" />
                <span>Fast Express PAN India Delivery Across All PIN Codes</span>
              </div>
            </div>

            <div className="pt-4">
              <Link href="/about">
                <Button
                  variant="outline"
                  size="md"
                  className="flex items-center gap-2 text-xs tracking-widest"
                >
                  <span>READ OUR STORY</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
