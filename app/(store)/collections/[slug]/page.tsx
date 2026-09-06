import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import prisma from "@/lib/db/prisma";
import { ProductGrid } from "@/components/product/ProductGrid";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props) {
  const collection = await prisma.collection.findUnique({
    where: { slug: params.slug },
  });
  if (!collection) return { title: "Collection — District19" };
  return {
    title: `${collection.name} Capsule — District19`,
    description: collection.description || collection.tagline,
  };
}

export default async function CollectionDetailPage({ params }: Props) {
  const { slug } = params;

  const collection = await prisma.collection.findUnique({
    where: { slug },
  });

  if (!collection) notFound();

  const products = await prisma.product.findMany({
    where: {
      collectionId: collection.id,
      isPublished: true,
    },
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        where: { isActive: true },
        select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
      },
      reviews: { select: { rating: true } },
    },
  });

  return (
    <div className="space-y-12 pb-16">
      {/* Editorial Header Banner */}
      <div className="relative min-h-[40vh] bg-black flex items-end p-8 sm:p-14 border-b border-[#222]">
        {collection.bannerImage && (
          <Image
            src={collection.bannerImage}
            alt={collection.name}
            fill
            priority
            sizes="100vw"
            className="object-cover brightness-50"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />

        <div className="relative z-10 max-w-4xl space-y-3">
          <nav className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-400">
            <Link href="/" className="hover:text-white">Home</Link>
            <span>/</span>
            <Link href="/collections" className="hover:text-white">Collections</Link>
            <span>/</span>
            <span className="text-white">{collection.name}</span>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
            {collection.name}
          </h1>
          {collection.tagline && (
            <p className="text-sm sm:text-base text-neutral-300 font-sans max-w-xl">
              {collection.tagline}
            </p>
          )}
        </div>
      </div>

      {/* Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ProductGrid products={products} columns={4} />
      </div>
    </div>
  );
}
