import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import prisma from "@/lib/db/prisma";

export const metadata = {
  title: "Collections",
  description: "Explore curated capsules and limited drops from District19.",
};

export default async function CollectionsPage() {
  let collections: Array<{
    slug: string;
    name: string;
    tagline: string | null;
    bannerImage: string | null;
    _count: { products: number };
  }> = [];

  try {
    collections = await prisma.collection.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: { isPublished: true } } } },
      },
    });
  } catch (error) {
    console.error("Error fetching collections:", error);
  }

  return (
    <div className="d19-container py-10 sm:py-12 space-y-10">
      <div className="border-b border-[#222222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Curated Drops & Concepts
        </span>
        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          COLLECTIONS
        </h1>
      </div>

      {collections.length === 0 ? (
        <div className="text-center py-20 bg-[#0E0E0E] border border-[#222222] p-8 max-w-2xl mx-auto rounded-sm space-y-4">
          <span className="text-[10px] font-mono tracking-widest uppercase text-neutral-400 bg-[#1A1A1A] px-2.5 py-1 border border-[#333]">
            CAPSULE ARCHIVE
          </span>
          <h4 className="text-lg font-black uppercase tracking-tight text-white">
            COLLECTIONS UPDATING SHORTLY
          </h4>
          <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
            Our curated streetwear capsules are currently being updated. Check back shortly or head to our Custom Studio to design your own heavyweight tee.
          </p>
          <div className="pt-2">
            <Link
              href="/customize"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-white text-black font-bold text-xs uppercase tracking-widest hover:bg-neutral-200 transition-colors"
            >
              <span>ENTER CUSTOM STUDIO</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {collections.map((col) => (
            <Link
              key={col.slug}
              href={`/collections/${col.slug}`}
              className="group relative aspect-[16/10] bg-[#141414] border border-[#262626] hover:border-neutral-400 transition-colors overflow-hidden flex flex-col justify-end p-8"
            >
              {col.bannerImage && (
                <Image
                  src={col.bannerImage}
                  alt={col.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover brightness-60 group-hover:scale-105 group-hover:brightness-75 transition-all duration-700 ease-out"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

              <div className="relative z-10 space-y-2">
                <span className="text-[10px] font-mono font-bold tracking-widest text-amber-400 uppercase">
                  {col._count.products} PIECES IN CAPSULE
                </span>
                <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
                  {col.name}
                </h3>
                {col.tagline && (
                  <p className="text-xs sm:text-sm text-neutral-300 max-w-md">
                    {col.tagline}
                  </p>
                )}
                <div className="pt-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white group-hover:translate-x-1 transition-transform">
                    <span>EXPLORE CAPSULE</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
