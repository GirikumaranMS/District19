import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";

export function CategoryBanners() {
  const categories = [
    {
      title: "MEN'S OVERSIZED",
      tagline: "240–250 GSM French Terry. Heavy boxy drape.",
      buttonText: "SHOP OVERSIZED",
      link: "/category/oversized",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80",
    },
    {
      title: "DTF GRAPHIC TEES",
      tagline: "High-Definition multi-color transfer graphics.",
      buttonText: "SHOP GRAPHICS",
      link: "/category/graphic-tees",
      image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=80",
    },
    {
      title: "CUSTOM LAB (NO MOQ)",
      tagline: "Design your company/brand logo. 1+ pcs.",
      buttonText: "CUSTOMIZE NOW",
      link: "/customize",
      image: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&auto=format&fit=crop&q=80",
    },
    {
      title: "LIMITED MEN'S DROPS",
      tagline: "Strictly numbered batches. No restocks.",
      buttonText: "EXPLORE DROPS",
      link: "/category/limited-drops",
      image: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=80",
      isHighlight: true,
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest text-neutral-400 uppercase">
            Curated Categories
          </span>
          <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
            SHOP BY SILHOUETTE
          </h2>
        </div>
        <Link
          href="/shop"
          className="text-xs font-bold uppercase tracking-widest text-neutral-300 hover:text-white flex items-center gap-1.5 underline underline-offset-4"
        >
          <span>View All 24+ Pieces</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {categories.map((cat) => (
          <Link
            key={cat.title}
            href={cat.link}
            className="group relative aspect-[3/4] overflow-hidden bg-[#141414] border border-[#222] hover:border-neutral-500 transition-colors flex flex-col justify-end p-6"
          >
            {/* Background Image */}
            <Image
              src={cat.image}
              alt={cat.title}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover brightness-75 group-hover:scale-105 group-hover:brightness-90 transition-all duration-700 ease-out"
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

            {/* Content */}
            <div className="relative z-10 space-y-2">
              {cat.isHighlight && (
                <span className="inline-block px-2 py-0.5 bg-red-600 text-white text-[9px] font-mono font-bold uppercase tracking-wider">
                  EXCLUSIVE
                </span>
              )}
              <h3 className="text-xl font-black uppercase tracking-tight text-white">
                {cat.title}
              </h3>
              <p className="text-xs text-neutral-300 font-normal">
                {cat.tagline}
              </p>
              <div className="pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white group-hover:translate-x-1 transition-transform">
                  <span>{cat.buttonText}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
