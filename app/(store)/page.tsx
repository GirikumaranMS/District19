import React from "react";
import prisma from "@/lib/db/prisma";
import { HeroSection } from "@/components/home/HeroSection";
import { CategoryBanners } from "@/components/home/CategoryBanners";
import { NewArrivalsCarousel } from "@/components/home/NewArrivalsCarousel";
import { BestSellersGrid } from "@/components/home/BestSellersGrid";
import { EditorialPromo } from "@/components/home/EditorialPromo";
import { BrandStory } from "@/components/home/BrandStory";
import { CollectionShowcase } from "@/components/home/CollectionShowcase";
import { InstagramGrid } from "@/components/home/InstagramGrid";
import { NewsletterSection } from "@/components/home/NewsletterSection";

// Revalidate every 60s
export const revalidate = 60;

export default async function HomePage() {
  // Fetch CMS sections
  const heroSection = await prisma.homepageSection.findUnique({
    where: { sectionKey: "hero" },
  });
  const promoBanner = await prisma.homepageSection.findUnique({
    where: { sectionKey: "promo_banner" },
  });
  const brandStory = await prisma.homepageSection.findUnique({
    where: { sectionKey: "brand_story" },
  });

  // Fetch New Arrivals
  const newArrivals = await prisma.product.findMany({
    where: { isPublished: true, isNew: true },
    take: 8,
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

  // Fetch Best Sellers / Edit
  const bestSellers = await prisma.product.findMany({
    where: { isPublished: true, isBestSeller: true },
    take: 4,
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
    <div className="flex flex-col w-full">
      {/* 1. Hero Section */}
      <HeroSection data={heroSection} />

      {/* 2. Featured Categories (Oversized, Graphics, Minimal, Limited Drops) */}
      <CategoryBanners />

      {/* 3. New Arrivals Carousel */}
      <NewArrivalsCarousel products={newArrivals} />

      {/* 4. Best Sellers: The District19 Edit */}
      <BestSellersGrid products={bestSellers} />

      {/* 5. Editorial Promotional Banner */}
      <EditorialPromo data={promoBanner} />

      {/* 6. Brand Story & Philosophy */}
      <BrandStory data={brandStory} />

      {/* 7. Collection Showcase (District / 01 The Essentials) */}
      <CollectionShowcase />

      {/* 8. Instagram Community Grid */}
      <InstagramGrid />

      {/* 9. Newsletter Section */}
      <NewsletterSection />
    </div>
  );
}
