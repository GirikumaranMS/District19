import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/Button";

interface EditorialPromoProps {
  data?: {
    title?: string | null;
    subtitle?: string | null;
    content?: string | null;
    imageUrl?: string | null;
    linkUrl?: string | null;
  } | null;
}

export function EditorialPromo({ data }: EditorialPromoProps) {
  const title = data?.title || "WEAR YOUR IDENTITY.";
  const subtitle = data?.subtitle || "STREETWEAR SILHOUETTES • RELAXED OVERSIZED FIT";
  const text =
    data?.content ||
    "Engineered for those who demand substance. Available in multiple fabric weights for a structured drop-shoulder drape that holds its shape wash after wash. Choose from original graphic prints or design your own bespoke piece.";
  const imageUrl =
    data?.imageUrl ||
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1600&auto=format&fit=crop&q=85";
  const linkUrl = data?.linkUrl || "/shop";

  return (
    <section
      data-store-keep-dark="true"
      className="relative w-full py-28 sm:py-36 overflow-hidden bg-black flex items-center justify-center"
    >
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src={imageUrl}
          alt="District19 Uniform"
          fill
          sizes="100vw"
          className="object-cover object-center brightness-[0.35]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-black/80" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
        <span className="inline-block text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
          {subtitle}
        </span>

        <h2 className="text-3xl sm:text-5xl md:text-6xl font-black uppercase tracking-tighter text-white leading-tight">
          {title}
        </h2>

        <p className="max-w-2xl mx-auto text-sm sm:text-base text-neutral-300 leading-relaxed">
          {text}
        </p>

        <div className="pt-4">
          <Link href={linkUrl}>
            <Button
              variant="primary"
              size="lg"
              className="text-xs sm:text-sm tracking-widest px-8"
            >
              SHOP THE COLLECTION
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
