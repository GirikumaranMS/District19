import React from "react";
import type { Metadata } from "next";
import siteConfig from "@/config/site";
import { getCachedHomePageData } from "@/lib/cache/catalog-cache";
import { HeroSlider } from "@/components/home/HeroSlider";
import { LatestDrop } from "@/components/home/LatestDrop";
import { CommunityReviews } from "@/components/home/CommunityReviews";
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
  let products: any[] = [];
  let reviews: any[] = [];
  let customSlides: any[] | undefined = undefined;
  try {
    const { value } = await getCachedHomePageData();
    products = value.products;
    reviews = value.reviews;
    customSlides = value.customSlides;
  } catch (error) {
    console.error("Error fetching homepage data:", error);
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
