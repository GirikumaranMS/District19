"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Copy, Check, Upload, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function AdminMediaPage() {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const mediaItems = [
    {
      id: "med_1",
      name: "Hero Men's Streetwear Model",
      url: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1800&auto=format&fit=crop&q=85",
      category: "Hero Banners",
    },
    {
      id: "med_2",
      name: "Men's 240-250 GSM Heavyweight French Terry (Front)",
      url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80",
      category: "Products",
    },
    {
      id: "med_3",
      name: "Men's Street Code DTF Typography Back Print",
      url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1000&auto=format&fit=crop&q=80",
      category: "Products",
    },
    {
      id: "med_4",
      name: "Core Minimalist Pure White 250 GSM Blank",
      url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1000&auto=format&fit=crop&q=80",
      category: "Products",
    },
    {
      id: "med_5",
      name: "Everyday Uniform Men's Editorial Banner",
      url: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1600&auto=format&fit=crop&q=85",
      category: "Banners",
    },
    {
      id: "med_6",
      name: "Limited 19/19 Men's Acid Wash Vintage",
      url: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1000&auto=format&fit=crop&q=80",
      category: "Products",
    },
  ];

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Assets Library
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            MEDIA & PHOTOGRAPHY ({mediaItems.length})
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {mediaItems.map((item) => (
          <div key={item.id} className="bg-[#0E0E0E] border border-[#222] overflow-hidden space-y-2 p-3 group">
            <div className="relative aspect-[4/5] bg-neutral-900 overflow-hidden">
              <Image
                src={item.url}
                alt={item.name}
                fill
                sizes="300px"
                className="object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="space-y-1">
              <span className="text-[9px] font-mono uppercase text-amber-400 font-bold block">
                {item.category}
              </span>
              <h4 className="text-xs font-bold uppercase text-white truncate">{item.name}</h4>
            </div>
            <button
              onClick={() => handleCopy(item.url)}
              className="w-full py-1.5 bg-[#181818] hover:bg-white hover:text-black text-neutral-300 text-[11px] font-mono uppercase font-bold flex items-center justify-center gap-1.5 transition-colors border border-[#2a2a2a]"
            >
              {copiedUrl === item.url ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>COPIED URL!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>COPY IMAGE URL</span>
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
