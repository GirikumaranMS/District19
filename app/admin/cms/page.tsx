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
} from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminField,
  adminInputClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";
import {
  AdminAnnouncementsManager,
  AdminFaqManager,
  AdminLookbookManager,
} from "@/components/admin/CmsCatalogManagers";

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
    <div className="space-y-6 w-full">
      <AdminPageHeader
        title="Homepage CMS"
        subtitle="Manage hero slides, promotional copy, and the storefront announcement bar."
        actions={
          <AdminButton type="button" onClick={handleSaveCMS}>
            Save changes
          </AdminButton>
        }
      />

      <form onSubmit={handleSaveCMS} className="space-y-6">
        {/* Section 1: Hero Carousel Slides */}
        <AdminCard
          title={`Hero carousel slides (${slides.length})`}
          subtitle="Reorder slides, edit copy, and upload hero images."
          actions={
            <AdminButton type="button" variant="secondary" size="sm" onClick={addSlide}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add slide</span>
            </AdminButton>
          }
        >
          <div className="space-y-4">
            {slides.map((slide, idx) => (
              <div
                key={slide.id || idx}
                className="p-4 rounded-xl bg-[var(--admin-surface-2)]/60 border border-[var(--admin-border)] space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-2.5">
                  <span className="text-xs font-semibold text-[var(--admin-text)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] flex items-center justify-center text-[11px] font-semibold">
                      {idx + 1}
                    </span>
                    Slide {idx + 1}: {slide.kicker}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSlide(idx, "up")}
                      className="p-1.5 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] disabled:opacity-30 transition"
                      title="Move up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => moveSlide(idx, "down")}
                      className="p-1.5 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] disabled:opacity-30 transition"
                      title="Move down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSlide(idx)}
                      className="p-1.5 rounded text-red-600 dark:text-red-400 hover:bg-red-500/10 transition ml-1"
                      title="Delete slide"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  {/* Left Column: Image Preview & Upload */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-medium text-[var(--admin-text-muted)]">
                      Slide image
                    </label>
                    <div className="relative aspect-[16/9] w-full rounded-lg bg-[var(--admin-surface)] border border-[var(--admin-border)] overflow-hidden">
                      {slide.image ? (
                        <Image
                          src={slide.image}
                          alt={slide.headline}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--admin-text-subtle)]">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                      {uploadingIndex === idx && (
                        <div className="absolute inset-0 bg-black/75 flex items-center justify-center text-xs text-white">
                          Uploading...
                        </div>
                      )}
                    </div>
                    <label className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] hover:bg-[var(--admin-surface-2)] text-xs font-medium text-[var(--admin-text)] transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload file</span>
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
                    <AdminField label="Image path or URL">
                      <input
                        value={slide.image}
                        onChange={(e) => updateSlideField(idx, "image", e.target.value)}
                        placeholder="/images/hero/hero-1.webp"
                        className={adminInputClass}
                      />
                    </AdminField>
                  </div>

                  {/* Middle & Right Column: Copy & Actions */}
                  <div className="md:col-span-2 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <AdminField label="Kicker badge">
                        <input
                          value={slide.kicker}
                          onChange={(e) => updateSlideField(idx, "kicker", e.target.value)}
                          className={adminInputClass}
                        />
                      </AdminField>
                      <AdminField label="Headline">
                        <input
                          value={slide.headline}
                          onChange={(e) => updateSlideField(idx, "headline", e.target.value)}
                          className={adminInputClass}
                        />
                      </AdminField>
                    </div>
                    <AdminField label="Subtitle">
                      <textarea
                        rows={2}
                        value={slide.subtitle}
                        onChange={(e) => updateSlideField(idx, "subtitle", e.target.value)}
                        className={adminTextareaClass}
                      />
                    </AdminField>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <AdminField label="Primary CTA text">
                        <input
                          value={slide.primaryCta?.text || ""}
                          onChange={(e) => updateSlideCta(idx, "text", e.target.value)}
                          className={adminInputClass}
                        />
                      </AdminField>
                      <AdminField label="Primary CTA link">
                        <input
                          value={slide.primaryCta?.href || ""}
                          onChange={(e) => updateSlideCta(idx, "href", e.target.value)}
                          className={adminInputClass}
                        />
                      </AdminField>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </AdminCard>

        {/* Section 2: Promotional Banner Settings */}
        <AdminCard title="Editorial promotional banner">
          <div className="space-y-4">
            <AdminField label="Banner headline">
              <input
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
            <AdminField label="Banner paragraph">
              <textarea
                rows={3}
                value={promoContent}
                onChange={(e) => setPromoContent(e.target.value)}
                className={adminTextareaClass}
              />
            </AdminField>
          </div>
        </AdminCard>

        {/* Section 3: Announcement Bar */}
        <AdminCard title="Storefront announcement bar">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AdminField label="Announcement text">
              <input
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
            <AdminField label="Target route">
              <input
                value={announcementLink}
                onChange={(e) => setAnnouncementLink(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
          </div>
        </AdminCard>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <AdminButton type="submit">Publish homepage changes</AdminButton>
          {isSaved && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Live homepage and hero carousel updated.
            </span>
          )}
          {saveError && (
            <span className="text-xs font-medium text-red-600 dark:text-red-400">
              {saveError}
            </span>
          )}
        </div>
      </form>

      <AdminAnnouncementsManager />
      <AdminFaqManager />
      <AdminLookbookManager />
    </div>
  );
}
