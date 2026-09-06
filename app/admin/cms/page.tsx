"use client";

import React, { useState } from "react";
import { Check, Sparkles, Sliders } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminCMSPage() {
  const [announcementText, setAnnouncementText] = useState("FREE SHIPPING ON ORDERS OVER ₹999 • USE CODE: WELCOME10 FOR 10% OFF");
  const [announcementLink, setAnnouncementLink] = useState("/shop");

  const [heroTitle, setHeroTitle] = useState("WEAR YOUR IDENTITY.");
  const [heroSubtitle, setHeroSubtitle] = useState("MEN'S 240–250 GSM FRENCH TERRY");
  const [heroContent, setHeroContent] = useState("Exclusive heavyweight Men's streetwear engineered with loopback French Terry drape, precision DTF graphics, and custom creator studio with No MOQ.");
  const [heroImage, setHeroImage] = useState("https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1800&auto=format&fit=crop&q=85");

  const [promoTitle, setPromoTitle] = useState("WEAR YOUR IDENTITY.");
  const [promoContent, setPromoContent] = useState("Engineered from ultra-dense 240–250 GSM loopback French Terry cotton. Drop-shoulder boxy architecture built to outlast trends and outwear the streets.");

  const [isSaved, setIsSaved] = useState(false);

  const handleSaveCMS = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await Promise.all([
        fetch("/api/cms/homepage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sectionKey: "hero",
            title: heroTitle,
            subtitle: heroSubtitle,
            content: heroContent,
            imageUrl: heroImage,
          }),
        }),
        fetch("/api/cms/homepage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sectionKey: "promo_banner",
            title: promoTitle,
            subtitle: "HEAVYWEIGHT COTTON. RELAXED SILHOUETTES.",
            content: promoContent,
          }),
        }),
      ]);

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Storefront Content Management
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
          HOMEPAGE CMS & BANNERS
        </h1>
      </div>

      <form onSubmit={handleSaveCMS} className="space-y-8">
        {/* Announcement Bar Settings */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            1. Top Announcement Marquee
          </h3>
          <Input
            label="Marquee Message Text"
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
          />
          <Input
            label="Destination Link"
            value={announcementLink}
            onChange={(e) => setAnnouncementLink(e.target.value)}
          />
        </div>

        {/* Hero Section Settings */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            2. Main Hero Section
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Brand Slogan / Tagline"
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
            />
            <Input
              label="Main Headline"
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
            />
          </div>
          <Input
            label="Background Image URL"
            value={heroImage}
            onChange={(e) => setHeroImage(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Supporting Narrative
            </label>
            <textarea
              rows={3}
              value={heroContent}
              onChange={(e) => setHeroContent(e.target.value)}
              className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-xs text-white focus:outline-none focus:border-white"
            />
          </div>
        </div>

        {/* Promo Banner Settings */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            3. Editorial Promotional Banner
          </h3>
          <Input
            label="Banner Headline"
            value={promoTitle}
            onChange={(e) => setPromoTitle(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Banner Paragraph
            </label>
            <textarea
              rows={3}
              value={promoContent}
              onChange={(e) => setPromoContent(e.target.value)}
              className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-xs text-white focus:outline-none focus:border-white"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Button type="submit" variant="primary" size="lg" className="text-xs tracking-widest px-8">
            PUBLISH HOMEPAGE CHANGES
          </Button>
          {isSaved && (
            <span className="text-xs text-emerald-400 font-mono font-bold flex items-center gap-1">
              <Check className="w-4 h-4" /> Live Homepage Updated!
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
