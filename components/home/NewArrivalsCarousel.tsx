"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Button } from "@/components/ui/Button";

interface NewArrivalsCarouselProps {
  products: any[];
}

export function NewArrivalsCarousel({ products }: NewArrivalsCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = direction === "left" ? -340 : 340;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  if (!products || products.length === 0) return null;

  return (
    <section className="py-16 sm:py-20 bg-[#0A0A0A] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <SectionHeader
          eyebrow="Fresh off the line"
          title="NEW ARRIVALS"
          subtitle="Fresh pieces just dropped into the district."
          rightSlot={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="icon"
                size="icon"
                onClick={() => scroll("left")}
                aria-label="Scroll new arrivals left"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
              </Button>
              <Button
                type="button"
                variant="icon"
                size="icon"
                onClick={() => scroll("right")}
                aria-label="Scroll new arrivals right"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            </div>
          }
        />

        <div
          ref={scrollRef}
          className="flex gap-3 lg:gap-5 overflow-x-auto pb-4 pt-1 snap-x scrollbar-none"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {products.map((product) => (
            <div
              key={product.id}
              className="w-[240px] sm:w-[290px] flex-shrink-0 snap-start"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>

        <div className="pt-2">
          <Link href="/shop?sort=newest" className="inline-block">
            <Button variant="link">
              <span>View all</span>
              <ArrowRight className="w-4 h-4 btn-arrow" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
