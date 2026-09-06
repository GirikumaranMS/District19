import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";

export function CollectionShowcase() {
  const collectionItems = [
    {
      title: "Heavyweight Oversized Tee",
      color: "Obsidian Black",
      price: "₹1,499",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80",
      slug: "district19-heavyweight-oversized-tee",
    },
    {
      title: "Core Minimalist Tee",
      color: "Pure White",
      price: "₹999",
      image: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80",
      slug: "district19-core-minimalist-tee",
    },
    {
      title: "Street Code Graphic Tee",
      color: "Concrete Grey",
      price: "₹1,399",
      image: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=80",
      slug: "district19-street-code-graphic-tee",
    },
    {
      title: "19/19 Limited Edition Drop",
      color: "Acid Wash",
      price: "₹1,699",
      image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&q=80",
      slug: "district19-19-19-limited-edition-drop",
    },
  ];

  return (
    <section className="py-20 sm:py-28 bg-[#0C0C0C] border-t border-[#1C1C1C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-10 gap-4">
          <div>
            <span className="text-xs font-mono font-bold tracking-widest text-amber-400 uppercase">
              DISTRICT / 01 DROP
            </span>
            <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
              THE ESSENTIALS CAPSULE
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              4 foundational silhouettes engineered for effortless rotation.
            </p>
          </div>

          <Link
            href="/collections/the-essentials"
            className="px-6 py-3 bg-white text-black font-bold text-xs uppercase tracking-widest hover:bg-neutral-200 transition-colors flex items-center gap-2"
          >
            <span>EXPLORE DROP</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 4 Items Showcase Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {collectionItems.map((item) => (
            <Link
              key={item.slug}
              href={`/product/${item.slug}`}
              className="group flex flex-col bg-[#121212] border border-[#222222] hover:border-neutral-500 transition-colors overflow-hidden"
            >
              <div className="relative aspect-[4/5] bg-[#181818] overflow-hidden">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                />
              </div>
              <div className="p-4 space-y-1">
                <span className="text-[10px] font-mono uppercase text-neutral-500">
                  {item.color}
                </span>
                <h4 className="text-xs font-bold uppercase text-white group-hover:text-neutral-300 line-clamp-1">
                  {item.title}
                </h4>
                <div className="text-xs font-mono font-bold text-white pt-1">
                  {item.price}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
