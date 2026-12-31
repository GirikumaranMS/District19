"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  Check,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Upload,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface HeroSlide {
  id: string;
  image: string;
  kicker: string;
  headline: string;
  subtitle: string;
  primaryCta: { text: string; href: string };
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: "slide-1",
    image: "/images/hero/hero-1.webp",
    kicker: "CUSTOM STREETWEAR PRINTING",
    headline: "YOUR FIT. YOUR STORY. YOUR DISTRICT.",
    subtitle: "Custom printing meets relaxed streetwear cuts. Engineered with dropped shoulders and cotton knits in multiple fabric weights.",
    primaryCta: { text: "ENTER CUSTOM STUDIO", href: "/customize" },
  },
  {
    id: "slide-2",
    image: "/images/hero/hero-2.webp",
    kicker: "BESPOKE CRAFTSMANSHIP",
    headline: "ORIGINAL DESIGNS. BESPOKE CRAFT.",
    subtitle: "From single custom prints to creator collections. High durability, clean matte finish, and honest streetwear cuts.",
    primaryCta: { text: "START CUSTOM PRINT", href: "/customize" },
  },
  {
    id: "slide-3",
    image: "/images/hero/hero-3.webp",
    kicker: "STREETWEAR SILHOUETTES",
    headline: "STRUCTURED CUTS. BUILT FOR COMFORT.",
    subtitle: "Silhouette is everything. Relaxed chest profiles and dropped armholes tailored for modern oversized wear.",
    primaryCta: { text: "SHOP THE DROP", href: "/shop" },
  },
  {
    id: "slide-4",
    image: "/images/hero/hero-4.webp",
    kicker: "MULTIPLE FABRIC WEIGHTS",
    headline: "SUBSTANTIAL FABRIC DRAPE.",
    subtitle: "Quality cotton knit available in multiple fabric weights with comfortable feel and durable construction designed to keep its shape.",
    primaryCta: { text: "EXPLORE BLANKS", href: "/customize" },
  },
];

export default function AdminCMSPage() {
  const [slides, setSlides] = useState<HeroSlide[]>(DEFAULT_SLIDES);
  const [announcementId, setAnnouncementId] = useState<string | null>(null);
  const [announcementText, setAnnouncementText] = useState("PAN INDIA EXPRESS SHIPPING • FREE DELIVERY ON ALL ORDERS STARTING AT ₹1");
  const [announcementLink, setAnnouncementLink] = useState("/shipping-policy");

  const [promoTitle, setPromoTitle] = useState("WEAR YOUR IDENTITY.");
  const [promoContent, setPromoContent] = useState("Quality cotton apparel designed for everyday streetwear comfort. Dropped-shoulder silhouette built to outlast trends.");

  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/cms/homepage").then((res): Promise<any> => (res.ok ? res.json() : Promise.resolve({}))),
      fetch("/api/cms/announcements").then((res): Promise<any> => (res.ok ? res.json() : Promise.resolve({}))),
    ])
      .then(([data, annData]: [any, any]) => {
        if (data.heroSlides && Array.isArray(data.heroSlides) && data.heroSlides.length > 0) {
          setSlides(data.heroSlides);
        }
        if (data.sections) {
          const promo = data.sections.find((s: any) => s.sectionKey === "promo_banner");
          if (promo) {
            if (promo.title) setPromoTitle(promo.title);
            if (promo.content) setPromoContent(promo.content);
          }
        }
        if (Array.isArray(annData.announcements) && annData.announcements.length > 0) {
          setAnnouncementId(annData.announcements[0].id || null);
          setAnnouncementText(annData.announcements[0].text || announcementText);
          setAnnouncementLink(annData.announcements[0].link || announcementLink);
        }
      })
      .catch((err) => console.error("CMS load error:", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moveSlide = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= slides.length) return;
    const updated = [...slides];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    setSlides(updated);
  };

  const updateSlideField = (index: number, field: keyof HeroSlide, value: any) => {
    const updated = [...slides];
    updated[index] = { ...updated[index], [field]: value };
    setSlides(updated);
  };

  const updateSlideCta = (index: number, key: "text" | "href", value: string) => {
    const updated = [...slides];
    updated[index] = {
      ...updated[index],
      primaryCta: { ...updated[index].primaryCta, [key]: value },
    };
    setSlides(updated);
  };

  const handleFileUpload = async (index: number, file: File) => {
    try {
      setUploadingIndex(index);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "hero");

      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "x-district19-client": "admin" },
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.url) {
        updateSlideField(index, "image", data.url);
      } else {
        alert(data.message || "Upload failed");
      }
    } catch (err) {
      console.error("Hero image upload error:", err);
      alert("Failed to upload image");
    } finally {
      setUploadingIndex(null);
    }
  };

  const addSlide = () => {
    const newSlide: HeroSlide = {
      id: `slide-${Date.now()}`,
      image: "/images/hero/hero-1.webp",
      kicker: "NEW COLLECTION",
      headline: "NEW DISTRICT DROP",
      subtitle: "Engineered streetwear for the streets of tomorrow.",
      primaryCta: { text: "EXPLORE NOW", href: "/shop" },
    };
    setSlides([...slides, newSlide]);
  };

  const deleteSlide = (index: number) => {
    if (slides.length <= 1) {
      alert("At least one hero slide is required.");
      return;
    }
    setSlides(slides.filter((_, i) => i !== index));
  };

  const handleSaveCMS = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setIsSaved(false);
    try {
      const responses = await Promise.all([
        fetch("/api/cms/homepage", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "admin",
          },
          body: JSON.stringify({
            sectionKey: "hero_slides",
            title: "Storefront Hero Carousel",
            slides,
          }),
        }),
        fetch("/api/cms/homepage", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "admin",
          },
          body: JSON.stringify({
            sectionKey: "promo_banner",
            title: promoTitle,
            subtitle: "MULTIPLE FABRIC WEIGHTS. RELAXED SILHOUETTES.",
            content: promoContent,
          }),
        }),
        ...(announcementText.trim()
          ? [
              fetch(
                announcementId
                  ? `/api/cms/announcements/${announcementId}`
                  : "/api/cms/announcements",
                {
                  method: announcementId ? "PATCH" : "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-district19-client": "admin",
                  },
                  body: JSON.stringify({
                    text: announcementText.trim(),
                    link: announcementLink.trim() || "/shop",
                    isActive: true,
                  }),
                }
              ),
            ]
          : []),
      ]);

      const failed = responses.find((r) => !r.ok);
      if (failed) {
        const errBody = await failed.json().catch(() => ({}));
        setSaveError(errBody.message || `Failed to save CMS changes (${failed.status}).`);
        return;
      }

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (err) {
      console.error("Save CMS error:", err);
      setSaveError("Network error saving CMS changes.");
    }
  };

  return (
    <div className="space-y-8 w-full">
      <div className="border-b border-[#222] pb-6 flex items-center justify-between">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Storefront CMS & Media Management
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            HERO SLIDES & HOMEPAGE CMS
          </h1>
        </div>
        <Button
          type="button"
          onClick={handleSaveCMS}
          variant="primary"
          size="md"
          className="text-xs tracking-widest"
        >
          SAVE ALL CHANGES
        </Button>
      </div>

      <form onSubmit={handleSaveCMS} className="space-y-8">
        {/* Section 1: Hero Carousel Slides */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-6">
          <div className="flex items-center justify-between border-b border-[#222] pb-3">
            <div>
              <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white">
                1. Hero Carousel Slides ({slides.length} Slides)
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                Reorder slides, edit copy, and upload custom images from media storage.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addSlide}
              className="text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> ADD SLIDE
            </Button>
          </div>

          <div className="space-y-4">
            {slides.map((slide, idx) => (
              <div
                key={slide.id || idx}
                className="p-4 bg-[#141414] border border-[#262626] rounded-sm space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#222] pb-2">
                  <span className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#262626] text-white flex items-center justify-center text-[10px]">
                      {idx + 1}
                    </span>
                    Slide {idx + 1}: {slide.kicker}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSlide(idx, "up")}
                      className="p-1.5 text-neutral-400 hover:text-white disabled:opacity-30 disabled:hover:text-neutral-400 transition"
                      title="Move Up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => moveSlide(idx, "down")}
                      className="p-1.5 text-neutral-400 hover:text-white disabled:opacity-30 disabled:hover:text-neutral-400 transition"
                      title="Move Down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSlide(idx)}
                      className="p-1.5 text-red-400 hover:text-red-300 transition ml-2"
                      title="Delete Slide"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  {/* Left Column: Image Preview & Upload */}
                  <div className="space-y-2">
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                      Slide Image
                    </label>
                    <div className="relative aspect-[16/9] w-full bg-black border border-[#2a2a2a] overflow-hidden rounded">
                      {slide.image ? (
                        <Image
                          src={slide.image}
                          alt={slide.headline}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-600">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                      {uploadingIndex === idx && (
                        <div className="absolute inset-0 bg-black/80 flex items-center justify-center text-xs text-white font-mono">
                          Uploading...
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <label className="flex-1 cursor-pointer bg-[#222] hover:bg-[#2a2a2a] text-white text-[11px] font-mono py-1.5 px-3 rounded text-center transition flex items-center justify-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload File</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload(idx, file);
                          }}
                        />
                      </label>
                    </div>
                    <Input
                      label="Image Path / URL"
                      value={slide.image}
                      onChange={(e) => updateSlideField(idx, "image", e.target.value)}
                      placeholder="/images/hero/hero-1.webp"
                    />
                  </div>

                  {/* Middle & Right Column: Copy & Actions */}
                  <div className="md:col-span-2 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Kicker (Small Badge)"
                        value={slide.kicker}
                        onChange={(e) => updateSlideField(idx, "kicker", e.target.value)}
                      />
                      <Input
                        label="Headline"
                        value={slide.headline}
                        onChange={(e) => updateSlideField(idx, "headline", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                        Subtitle / Description
                      </label>
                      <textarea
                        rows={2}
                        value={slide.subtitle}
                        onChange={(e) => updateSlideField(idx, "subtitle", e.target.value)}
                        className="w-full bg-[#181818] border border-[#2a2a2a] p-2.5 text-xs text-white focus:outline-none focus:border-white rounded"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Primary CTA Text"
                        value={slide.primaryCta?.text || ""}
                        onChange={(e) => updateSlideCta(idx, "text", e.target.value)}
                      />
                      <Input
                        label="Primary CTA Link"
                        value={slide.primaryCta?.href || ""}
                        onChange={(e) => updateSlideCta(idx, "href", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Promotional Banner Settings */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            2. Editorial Promotional Banner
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
              className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-xs text-white focus:outline-none focus:border-white rounded"
            />
          </div>
        </div>

        {/* Section 3: Announcement Bar */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            3. Storefront Announcement Ticker
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Announcement Text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
            />
            <Input
              label="Target Route"
              value={announcementLink}
              onChange={(e) => setAnnouncementLink(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Button type="submit" variant="primary" size="lg" className="text-xs tracking-widest px-8">
            PUBLISH HOMEPAGE CHANGES
          </Button>
          {isSaved && (
            <span className="text-xs text-emerald-400 font-mono font-bold flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Live Homepage & Hero Carousel Updated!
            </span>
          )}
          {saveError && (
            <span className="text-xs text-red-400 font-mono font-bold">
              {saveError}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
