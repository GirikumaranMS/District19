import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getCachedCollectionPage } from "@/lib/cache/catalog-cache";
import { ProductGrid } from "@/components/product/ProductGrid";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props) {
  try {
    const {
      value: { collection },
    } = await getCachedCollectionPage(params.slug);
    if (!collection) return { title: "Collection" };
    return {
      title: `${collection.name} Capsule`,
      description: collection.description || collection.tagline,
    };
  } catch (error) {
    console.error("Error generating collection metadata:", error);
    return { title: "Collection" };
  }
}

export default async function CollectionDetailPage({ params }: Props) {
  const { slug } = params;

  let collection: {
    id: string;
    name: string;
    tagline: string | null;
    bannerImage: string | null;
  } | null = null;
  let products: any[] = [];
  let dbUnavailable = false;

  try {
    const { value } = await getCachedCollectionPage(slug);
    collection = value.collection;
    products = value.products;
  } catch (error) {
    console.error("Error fetching collection:", error);
    dbUnavailable = true;
  }

  if (!dbUnavailable && !collection) notFound();

  const displayName = collection?.name || slug.replace(/-/g, " ");

  return (
    <div className="space-y-10 pb-16">
      {/* Compact Editorial Collection Header (aligned to shared .d19-container, zero empty top void) */}
      <div className="relative bg-[#0E0E0E] py-8 sm:py-12 border-b border-white/10 overflow-hidden">
        {collection?.bannerImage && (
          <Image
            src={collection.bannerImage}
            alt={displayName}
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/75 to-[#0A0A0A]/55" />

        <div className="d19-container relative z-10 space-y-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-400">
            <Link href="/" className="hover:text-white transition-colors">Home</Link>
            <span>/</span>
            <Link href="/collections" className="hover:text-white transition-colors">Collections</Link>
            <span>/</span>
            <span className="text-white">{displayName}</span>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
            {displayName}
          </h1>
          {collection?.tagline && (
            <p className="text-sm sm:text-base text-neutral-300 font-sans max-w-xl">
              {collection.tagline}
            </p>
          )}
        </div>
      </div>

      {/* Grid */}
      <div className="d19-container">
        <ProductGrid products={products} columns={4} />
      </div>
    </div>
  );
}
