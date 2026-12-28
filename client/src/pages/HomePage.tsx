import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Layers, Palette, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/products/ProductCard";
import { catalogApi } from "@/services/api";
import type { Product } from "@/types/domain";

function ProductRowSection({
  eyebrow,
  title,
  ctaLabel,
  ctaTo,
  queryKey,
  params,
  emptyCopy,
}: {
  eyebrow: string;
  title: string;
  ctaLabel: string;
  ctaTo: string;
  queryKey: unknown[];
  params: Record<string, string | number | boolean | undefined>;
  emptyCopy: string;
}) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => catalogApi.listProducts({ limit: 4, ...params }),
    retry: false,
  });

  const products: Product[] = data?.data || [];

  return (
    <section className="d19-container py-14 space-y-6 border-b border-white/10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-400">
            {eyebrow}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            {title}
          </h2>
        </div>
        <Link
          to={ctaTo}
          className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-amber-400 hover:underline"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="aspect-[4/5] rounded-xl bg-[#111111] border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="p-6 rounded-xl border border-white/10 bg-[#111111] flex items-center justify-between gap-4">
          <p className="text-xs text-[#A3A3A3]">
            Unable to load catalog records from `/api/v1/products`.
          </p>
          <Button size="sm" variant="secondary" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="p-6 rounded-xl border border-white/10 bg-[#111111] text-xs text-[#A3A3A3]">
          {emptyCopy}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}

export function HomePage() {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const collections = [
    {
      title: "The Essentials",
      slug: "the-essentials",
      subtitle: "240–280 GSM dropped-shoulder staples",
      image: "/assets/garments/tee-black.png",
    },
    {
      title: "District Graphics",
      slug: "graphic-drops",
      subtitle: "Limited editorial graphic capsules",
      image: "/assets/products/card-surya.jpg",
    },
    {
      title: "Custom Studio Blanks",
      slug: "custom-studio",
      subtitle: "Front, back & sleeve printable silhouettes",
      image: "/assets/garments/tee-white.png",
    },
  ];

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribed(true);
    toast.success("Subscribed to District19 drop alerts.");
    setNewsletterEmail("");
  };

  return (
    <div className="flex flex-col">
      {/* 1. Hero Banner */}
      <section className="relative border-b border-white/10 overflow-hidden">
        <div className="d19-container py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge variant="amber">ORIGINAL &amp; CUSTOM STREETWEAR · INDIA</Badge>
            <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[1.02] text-white">
              YOUR FIT. YOUR STORY. <span className="text-amber-400">YOUR DISTRICT.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#A3A3A3] max-w-xl leading-relaxed">
              In-house cut, stitched, and direct-printed oversized streetwear. Shop original ready-made capsules or launch the online Design Studio to build your own garment.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button size="lg" asChild>
                <Link to="/shop">
                  Shop All Drops
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
              <Button size="lg" variant="secondary" asChild>
                <Link to="/design/oversized-tee">Design Your Tee</Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-white/15 bg-[#111111]">
              <img
                src="/assets/hero/hero-1.webp"
                alt="District19 oversized streetwear collection"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-5">
                <p className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
                  BOX-CUT 240+ GSM COMBED COTTON
                </p>
                <p className="text-sm font-bold text-white mt-0.5">
                  Crafted &amp; Printed In-House · Pan-India Dispatch
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop Ready-Made Section */}
      <ProductRowSection
        eyebrow="READY-MADE CAPSULES"
        title="Shop Ready-Made"
        ctaLabel="View Ready-Made"
        ctaTo="/shop?productType=READY_MADE"
        queryKey={["products", "home", "ready-made"]}
        params={{ productType: "READY_MADE" }}
        emptyCopy="No ready-made drops are published yet. Publish products via Admin or run database/seeds/seed.sql."
      />

      {/* 3. Design-Your-Own Section */}
      <ProductRowSection
        eyebrow="ONLINE DESIGN STUDIO"
        title="Design Your Own Blanks"
        ctaLabel="Open Studio"
        ctaTo="/design/oversized-tee"
        queryKey={["products", "home", "customizable"]}
        params={{ productType: "CUSTOMIZABLE" }}
        emptyCopy="No customizable blanks are published yet."
      />

      {/* 4. New Arrivals */}
      <ProductRowSection
        eyebrow="FRESH OFF THE PRESS"
        title="New Arrivals"
        ctaLabel="Shop Newest"
        ctaTo="/shop?sort=newest"
        queryKey={["products", "home", "new"]}
        params={{ isNew: true, sort: "newest" }}
        emptyCopy="No new arrivals published yet."
      />

      {/* 5. Best Sellers */}
      <ProductRowSection
        eyebrow="COMMUNITY FAVORITES"
        title="Best Sellers"
        ctaLabel="Shop Best Sellers"
        ctaTo="/shop?sort=bestseller"
        queryKey={["products", "home", "bestseller"]}
        params={{ bestSeller: true, sort: "bestseller" }}
        emptyCopy="No best sellers marked yet."
      />

      {/* 6. Featured Collections */}
      <section className="d19-container py-16 space-y-6 border-b border-white/10">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-400">
            CURATED ARCHIVES
          </span>
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            Featured Collections
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {collections.map((col) => (
            <Link
              key={col.slug}
              to={`/collections/${col.slug}`}
              className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-white/10 bg-[#111111] hover:border-amber-400/60 transition-colors"
            >
              <img
                src={col.image}
                alt={col.title}
                className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent p-5 flex flex-col justify-end">
                <h3 className="text-lg font-black uppercase text-white group-hover:text-amber-400 transition-colors">
                  {col.title}
                </h3>
                <p className="text-xs text-[#A3A3A3] mt-0.5">{col.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. Brand Story & Custom Printing Promotion */}
      <section className="d19-container py-16 grid grid-cols-1 lg:grid-cols-2 gap-8 border-b border-white/10">
        <div className="p-8 rounded-2xl border border-white/10 bg-[#111111] space-y-4">
          <Badge variant="neutral">BRAND STORY</Badge>
          <h2 className="text-2xl font-black uppercase text-white">
            MANUFACTURED FOR THE STREETS OF INDIA
          </h2>
          <p className="text-sm text-[#A3A3A3] leading-relaxed">
            Every District19 tee starts on our own cutting tables—240+ GSM combed cotton with structured dropped shoulders—and runs through precision DTG printing and seam-by-seam inspection before dispatch.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-neutral-300">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Multi-Weight Combed Cotton</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Quality Check Every Print</span>
            </div>
          </div>
        </div>

        <div className="p-8 rounded-2xl border border-amber-400/35 bg-[#111111] space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <Badge variant="amber">CUSTOM PRINTING STUDIO</Badge>
            <h2 className="text-2xl font-black uppercase text-white">
              FRONT, BACK &amp; SLEEVE ARTWORK IN REAL TIME
            </h2>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Upload transparent PNG/JPG/SVG graphics, style custom typography, preview across garment shades, and export print-ready 300 DPI files straight to our press floor.
            </p>
          </div>
          <div className="pt-2">
            <Button asChild size="lg">
              <Link to="/design/oversized-tee">
                <Palette className="w-4 h-4" />
                <span>Launch Fabric.js Studio</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 8. Newsletter Section */}
      <section className="d19-container py-16">
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-lg">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-amber-400">
              <Sparkles className="w-4 h-4" />
              <span>PRIORITY DROP ALERTS</span>
            </div>
            <h2 className="text-2xl font-black uppercase text-white">
              JOIN THE DISTRICT19 DISPATCH LIST
            </h2>
            <p className="text-xs sm:text-sm text-[#A3A3A3]">
              Get notified on restocks, numbered capsules, and Studio blank releases.
            </p>
          </div>

          {subscribed ? (
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>You&apos;re on the list.</span>
            </div>
          ) : (
            <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="min-h-[44px] sm:w-72 rounded-md bg-[#0A0A0A] border border-white/15 px-3.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
              />
              <Button type="submit" size="lg">
                Subscribe
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
export default HomePage;
