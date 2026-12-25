import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/db/prisma";
import { withPriorPrice, withPriorPrices } from "@/lib/pricing-history";
import { ProductDetailsClient } from "@/components/product/ProductDetailsClient";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const product = await prisma.product.findUnique({
      where: { slug: params.slug },
      include: { images: true },
    });

    if (!product) {
      return { title: "Product Not Found" };
    }

    return {
      title: product.name,
      description: product.shortDescription || product.description,
      openGraph: {
        title: `${product.name} | District19`,
        description: product.description,
        images: product.images[0]?.url ? [product.images[0].url] : [],
      },
    };
  } catch (error) {
    console.error("Error generating product metadata:", error);
    return { title: "Product" };
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = params;

  let product: any = null;
  let dbUnavailable = false;

  try {
    product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        collection: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          orderBy: [{ colorName: "asc" }, { size: "asc" }],
        },
        reviews: {
          where: { isApproved: true },
          orderBy: { createdAt: "desc" },
        },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    if (product) {
      product = withPriorPrice(product);
    }
  } catch (error) {
    console.error("Error fetching product:", error);
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <span className="text-[10px] font-mono tracking-widest uppercase text-neutral-400 bg-[#1A1A1A] px-2.5 py-1 border border-[#333]">
          CATALOG UPDATE IN PROGRESS
        </span>
        <h1 className="text-2xl font-black uppercase tracking-tight text-white">
          PRODUCT TEMPORARILY UNAVAILABLE
        </h1>
        <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
          We are updating our catalog right now. Please check back shortly or explore our Custom Studio.
        </p>
        <div className="pt-2">
          <Link
            href="/shop"
            className="inline-block px-6 py-2.5 bg-white text-black font-bold text-xs uppercase tracking-widest hover:bg-neutral-200 transition-colors"
          >
            BACK TO SHOP
          </Link>
        </div>
      </div>
    );
  }

  if (!product || !product.isPublished) {
    notFound();
  }

  // Fetch related products
  let relatedProducts: any[] = [];
  try {
    relatedProducts = await prisma.product.findMany({
      where: {
        id: { not: product.id },
        isPublished: true,
        OR: [
          { categoryId: product.categoryId },
          { collectionId: product.collectionId },
        ],
      },
      take: 4,
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
        },
        reviews: { where: { isApproved: true }, select: { rating: true } },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    relatedProducts = withPriorPrices(relatedProducts);
  } catch (error) {
    console.error("Error fetching related products:", error);
  }

  return (
    <ProductDetailsClient
      product={product}
      relatedProducts={relatedProducts}
    />
  );
}
