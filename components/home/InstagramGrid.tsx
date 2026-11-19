import React from "react";
import Image from "next/image";
import { Instagram, ArrowUpRight } from "lucide-react";
import siteConfig from "@/config/site";

export function InstagramGrid() {
  const posts = [
    {
      image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=600&q=80",
      tag: `${siteConfig.social.instagramHandle} Oversized Fit`,
    },
    {
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=600&q=80",
      tag: "Oversized Fit Check",
    },
    {
      image: "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=600&q=80",
      tag: "Street Code Drop",
    },
    {
      image: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=600&q=80",
      tag: "Night District Series",
    },
    {
      image: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=600&q=80",
      tag: "240 GSM Fabric Weight",
    },
    {
      image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&q=80",
      tag: "Numbered Drop 19/19",
    },
  ];

  return (
    <section className="py-20 bg-[#0A0A0A] border-t border-[#1C1C1C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-mono font-bold tracking-widest text-neutral-400 uppercase">
              Community Gallery
            </span>
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
              @DISTRICT19_OFFICIAL ON THE STREETS
            </h2>
          </div>

          <a
            href="https://instagram.com/district19_official"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold uppercase tracking-widest text-white hover:underline flex items-center gap-1.5"
          >
            <Instagram className="w-4 h-4" />
            <span>Follow @district19_official</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* 6 Grid Images */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {posts.map((post, idx) => (
            <a
              key={idx}
              href="https://instagram.com/district19_official"
              target="_blank"
              rel="noreferrer"
              className="group relative aspect-square bg-[#141414] border border-[#222222] overflow-hidden"
            >
              <Image
                src={post.image}
                alt={post.tag}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                className="object-cover group-hover:scale-110 transition-transform duration-500 ease-out"
              />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-3 text-center">
                <Instagram className="w-5 h-5 text-white mb-1" />
                <span className="text-[10px] font-mono text-neutral-200 uppercase font-bold">
                  {post.tag}
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
