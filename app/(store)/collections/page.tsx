import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import prisma from "@/lib/db/prisma";

export const metadata = {
  title: "Streetwear Collections — District19",
  description: "Explore curated capsules and limited drops from District19.",
};

export default async function CollectionsPage() {
  const collections = await prisma.collection.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: { where: { isPublished: true } } } },
    },
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="border-b border-[#222222] pb-6 space-y-2">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Curated Drops & Concepts
        </span>
        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          COLLECTIONS
        </h1>
      </div>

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
    </div>
  );
}
