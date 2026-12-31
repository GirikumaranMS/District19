import React from "react";
import type { Metadata } from "next";
import prisma from "@/lib/db/prisma";
import siteConfig from "@/config/site";
import { withPriorPrices } from "@/lib/pricing-history";
import { HeroSlider } from "@/components/home/HeroSlider";
import { LatestDrop } from "@/components/home/LatestDrop";
import { CommunityReviews } from "@/components/home/CommunityReviews";
import { CustomerFeedbackSection } from "@/components/home/CustomerFeedbackSection";
import { getApprovedFeedbackSummary } from "@/lib/feedback/validation";
import { KnowYourPrint } from "@/components/home/KnowYourPrint";
import { HowItWorks } from "@/components/home/HowItWorks";
import { SeoFaqBlock } from "@/components/home/SeoFaqBlock";
import { Lookbook } from "@/components/home/Lookbook";

// Revalidate every 60s
export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute: siteConfig.name,
  },
  description: siteConfig.seo.defaultDescription,
  openGraph: {
    title: siteConfig.name,
    description: siteConfig.seo.defaultDescription,
    url: siteConfig.url,
    siteName: siteConfig.name,
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.seo.defaultDescription,
  },
};

export default async function HomePage() {
  // 1. Fetch Latest Drop products from live PostgreSQL database
  // In production (NODE_ENV=production), filter out sample DEMO products
  const isProduction = process.env.NODE_ENV === "production";
  let products: any[] = [];
  try {
    products = await prisma.product.findMany({
      where: {
        isPublished: true,
        ...(isProduction ? { NOT: { tags: { contains: "demo" } } } : {}),
      },
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          select: { id: true, colorName: true, colorHex: true, size: true, price: true, stock: true },
        },
        reviews: {
          where: { isApproved: true },
          select: { rating: true },
        },
        priceHistory: {
          orderBy: { effectiveFrom: "asc" },
          select: { price: true, effectiveFrom: true },
        },
      },
    });
    products = withPriorPrices(products);
  } catch (error) {
    console.error("Error fetching homepage products:", error);
  }

  // 2. Fetch real approved community reviews from DB (No fake reviews seeded!)
  let reviews: any[] = [];
  try {
    reviews = await prisma.review.findMany({
      where: { isApproved: true },
      take: 6,
      orderBy: { createdAt: "desc" },
      include: {
        product: { select: { name: true } },
      },
    });
  } catch (error) {
    console.error("Error fetching homepage reviews:", error);
  }

  // 3. Fetch approved customer feedback summary (no fake data)
  let feedbackSummary = {
    feedbacks: [] as Awaited<ReturnType<typeof getApprovedFeedbackSummary>>["feedbacks"],
    averageRating: 0,
    totalRatings: 0,
  };
  try {
    feedbackSummary = await getApprovedFeedbackSummary();
  } catch (error) {
    console.error("Error fetching homepage customer feedback:", error);
  }

  // 4. Fetch custom hero slides from database if configured
  let customSlides: any[] | undefined = undefined;
  try {
    const heroBlock = await prisma.contentBlock.findUnique({
      where: { blockKey: "hero_slides" },
    });
    if (heroBlock?.content) {
      const parsed = JSON.parse(heroBlock.content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        customSlides = parsed;
      }
    }
  } catch (error) {
    console.error("Error fetching hero slides:", error);
  }

  const sameAs = [
    siteConfig.social.instagram,
    siteConfig.social.facebook,
    siteConfig.social.youtube,
  ].filter((url): url is string => Boolean(url));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: `${siteConfig.url}${siteConfig.branding.logoPng}`,
      sameAs,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteConfig.name,
      url: siteConfig.url,
      potentialAction: {
        "@type": "SearchAction",
        target: `${siteConfig.url}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <div className="flex flex-col w-full">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {/* 1. Hero Slider (4 slides, Custom Studio overlay, priority loading, zero CLS) */}
      <HeroSlider slides={customSlides} />

      {/* 2. Latest Drop (from DB, real products) */}
      <LatestDrop products={products} />

      {/* 3. Community Reviews (empty state until real reviews provided; zero fake reviews) */}
      <CommunityReviews reviews={reviews} />

      {/* 4. Customer Feedback & Rating Section */}
      <CustomerFeedbackSection
        initialFeedbacks={feedbackSummary.feedbacks}
        initialAverageRating={feedbackSummary.averageRating}
        initialTotalRatings={feedbackSummary.totalRatings}
      />

      {/* 4. Merged 360° + Print Placement Showcase */}
      <KnowYourPrint />

      {/* 6. How It Works (3-step cards + WhatsApp/Instagram CTA A6) */}
      <HowItWorks />

      {/* 7. SEO FAQ block */}
      <SeoFaqBlock />

      {/* 8. Lookbook: studio renders + Custom Studio / Instagram CTA */}
      <Lookbook />
    </div>
  );
}
