import React from "react";
import Link from "next/link";
import Image from "next/image";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { formatCurrency } from "@/lib/utils";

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
      image: "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=800&q=80",
      slug: "district19-street-code-graphic-tee",
    },
    {
      title: "19/19 Limited Edition Drop",
      color: "Acid Wash",
      price: "₹1,699",
      image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80",
      slug: "district19-19-19-limited-edition-drop",
    },
  ];

  return (
    <section className="py-16 sm:py-20 bg-[#0A0A0A] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeader
          eyebrow="District / 01 drop"
          title="THE ESSENTIALS CAPSULE"
          subtitle="Four foundational silhouettes engineered for everyday rotation."
          viewAllHref="/collections/the-essentials"
          viewAllLabel="View all"
        />

        {/* 4 Items Showcase Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5">
          {collectionItems.map((item) => (
            <Link
              key={item.slug}
              href={`/product/${item.slug}`}
              className="group/card flex flex-col rounded-[10px] bg-[#111111] border border-white/10 hover:border-white/25 transition-[border-color,transform] duration-250 ease-out active:scale-[0.99] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A]"
            >
              <div className="p-2 pb-0">
                <div className="relative aspect-[3/4] rounded-[8px] bg-[#161616] overflow-hidden">
                  <Image
                    src={item.image}
                    alt={`${item.title} - front view`}
                    fill
                    sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
                    className="card-image-zoom object-cover transition-transform duration-400 ease-out motion-reduce:transition-none"
                  />
                </div>
              </div>
              <div className="flex flex-col flex-1 p-3 pt-2.5 gap-1.5">
                <div className="text-[15px] font-bold text-[#F5F5F5] tabular-nums">
                  {typeof item.price === "number" ? formatCurrency(item.price) : item.price}
                </div>
                <span className="text-[11px] text-[#A3A3A3] truncate block">
                  {item.color}
                </span>
                <h4 className="text-[13px] font-medium text-[#D4D4D4] line-clamp-1">
                  {item.title}
                </h4>
                <div className="mt-auto pt-2">
                  <span className="w-full h-10 rounded-[6px] border border-white/20 text-[12px] font-bold uppercase tracking-[0.06em] text-[#F5F5F5] flex items-center justify-center group-hover/card:border-amber-400 group-hover/card:bg-amber-400 group-hover/card:text-[#0A0A0A] transition-colors">
                    VIEW DROP
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
