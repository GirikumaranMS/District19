"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Maximize2, X, ChevronLeft, ChevronRight } from "lucide-react";

interface ImageGalleryProps {
  images: Array<{
    id?: string;
    url: string;
    alt?: string | null;
    viewType?: string;
  }>;
  productName: string;
  activeVariantImageUrl?: string | null;
}

export function ImageGallery({ images, productName, activeVariantImageUrl }: ImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const touchStartXRef = React.useRef<number | null>(null);

  const mergedImages = React.useMemo(() => {
    if (!activeVariantImageUrl) return images;
    const exists = images.findIndex((img) => img.url === activeVariantImageUrl);
    if (exists >= 0) {
      return [images[exists], ...images.filter((_, i) => i !== exists)];
    }
    return [{ url: activeVariantImageUrl, alt: productName, viewType: "variant" }, ...images];
  }, [images, activeVariantImageUrl, productName]);

  React.useEffect(() => {
    setSelectedIndex(0);
  }, [activeVariantImageUrl]);

  const fallbackImages = [
    { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1200&q=85", alt: productName, viewType: "front" },
  ];

  const galleryList = mergedImages.length > 0 ? mergedImages : fallbackImages;
  const currentImage = galleryList[selectedIndex] || galleryList[0];

  const handleTouchStart = (e: React.TouchEvent) => {
    if (galleryList.length <= 1) return;
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (galleryList.length <= 1 || touchStartXRef.current === null) return;
    const dx = touchStartXRef.current - e.changedTouches[0].clientX;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 36) return;
    setSelectedIndex((idx) =>
      dx > 0 ? (idx + 1) % galleryList.length : (idx - 1 + galleryList.length) % galleryList.length
    );
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Main Image Viewer */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative aspect-[4/5] w-full rounded-2xl bg-[#121212] border border-[#222222] overflow-hidden group"
      >
        <Image
          src={currentImage.url}
          alt={currentImage.alt || `${productName} view`}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 40vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 cursor-zoom-in"
          onClick={() => setIsFullscreen(true)}
        />

        {/* Prev / Next arrows for multi-image gallery */}
        {galleryList.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setSelectedIndex((idx) => (idx - 1 + galleryList.length) % galleryList.length)}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-sm border border-white/15 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedIndex((idx) => (idx + 1) % galleryList.length)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-sm border border-white/15 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* View Type Badge */}
        {currentImage.viewType && (
          <span className="absolute bottom-4 left-4 px-3 py-1 rounded-full bg-black/70 backdrop-blur-sm text-[10px] uppercase font-mono font-bold tracking-widest text-neutral-300 border border-white/10">
            {currentImage.viewType}
          </span>
        )}

        {/* Fullscreen Trigger */}
        <button
          onClick={() => setIsFullscreen(true)}
          className="absolute top-4 right-4 p-2.5 rounded-full bg-black/60 hover:bg-black text-white backdrop-blur-sm border border-white/10 transition-colors"
          aria-label="View fullscreen image"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Pagination indicator bar (mobile & desktop multi-image dot/bar strip) */}
      {galleryList.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5" aria-label="Gallery pagination">
          {galleryList.map((img, idx) => {
            const active = selectedIndex === idx;
            return (
              <button
                key={`dot-${idx}-${img.url}`}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                aria-label={`View photo ${idx + 1} of ${galleryList.length}`}
                aria-pressed={active}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  active ? "w-5 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60"
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Thumbnail Strip */}
      {galleryList.length > 1 && (
        <div className="hidden sm:grid grid-cols-5 gap-3">
          {galleryList.map((img, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedIndex(idx)}
              className={`relative aspect-[4/5] rounded-xl bg-[#141414] border overflow-hidden transition-all duration-150 ${
                selectedIndex === idx
                  ? "border-white ring-1 ring-white"
                  : "border-[#262626] opacity-60 hover:opacity-100"
              }`}
            >
              <Image
                src={img.url}
                alt={`${productName} thumbnail ${idx + 1}`}
                fill
                sizes="100px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
          <button
            onClick={() => setIsFullscreen(false)}
            className="absolute top-6 right-6 p-2.5 rounded-full bg-neutral-900 text-white hover:bg-neutral-800 border border-neutral-700 transition-colors z-50"
            aria-label="Close fullscreen"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="relative w-full max-w-4xl max-h-[90vh] aspect-[4/5] rounded-2xl overflow-hidden">
            <Image
              src={currentImage.url}
              alt={currentImage.alt || productName}
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>
        </div>
      )}
    </div>
  );
}
