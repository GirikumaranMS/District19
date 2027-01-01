"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Upload, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  AdminCard,
  AdminButton,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";
import { uploadImage } from "@/lib/storage/upload-client";
import { PRODUCT_SIZES, type ProductSize } from "@/config/sizes";

const STEPS = [
  { id: "step-details", label: "Details" },
  { id: "step-pricing", label: "Pricing" },
  { id: "step-stock", label: "Stock" },
  { id: "step-review", label: "Review" },
] as const;

export default function AddProductPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("1249");
  const [compareAtPrice, setCompareAtPrice] = useState("1549");
  const [sku, setSku] = useState("");
  const [stockPerSize, setStockPerSize] = useState("22");
  const [categoryId, setCategoryId] = useState("");
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedSizes, setSelectedSizes] = useState<ProductSize[]>(["S", "M", "L", "XL", "XXL"]);
  const [colorName, setColorName] = useState("Obsidian Black");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Track the step the admin has reached via scroll, focus, or click
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const sectionRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const lockObserverUntilRef = useRef<number>(0);

  const selectStepManually = (idx: number) => {
    lockObserverUntilRef.current = Date.now() + 900;
    setActiveStepIndex(idx);
  };

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.categories)) {
          setCategories(d.categories);
          if (d.categories[0]?.id) setCategoryId(d.categories[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleScroll = () => {
      if (Date.now() < lockObserverUntilRef.current) return;
      const els = sectionRefs.current;
      let current = 0;
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 260) {
          current = i;
        }
      }
      setActiveStepIndex(current);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const jumpToStep = (idx: number) => {
    selectStepManually(idx);
    const el = sectionRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const toggleSize = (size: ProductSize) => {
    setSelectedSizes((prev) =>
      prev.includes(size)
        ? prev.length > 1
          ? prev.filter((s) => s !== size)
          : prev
        : [...prev, size]
    );
  };

  const handlePhotoUpload = async (file: File) => {
    setUploading(true);
    setMessage(null);
    try {
      const { url } = await uploadImage(file, "admin");
      setImageUrl(url);
    } catch (err: any) {
      setMessage({ type: "error", text: err?.message || "Image upload failed." });
    } finally {
      setUploading(false);
    }
  };

  const submitProduct = async (publish: boolean) => {
    if (!name.trim()) {
      setMessage({ type: "error", text: "Please enter a product name." });
      jumpToStep(0);
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || "240 GSM combed cotton streetwear tee.",
          price: Number(price),
          compareAtPrice: compareAtPrice.trim() ? Number(compareAtPrice) : null,
          sku: sku.trim() || undefined,
          categoryId: categoryId || null,
          initialStock: Math.max(0, parseInt(stockPerSize, 10) || 20),
          colors: [colorName.trim() || "Obsidian Black"],
          sizes: selectedSizes,
          images: imageUrl.trim() ? [{ url: imageUrl.trim(), viewType: "front" }] : [],
          isFeatured: publish,
          isNew: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.message || "Could not create product." });
        return;
      }
      setMessage({
        type: "success",
        text: publish ? "Product published to storefront." : "Product saved as draft.",
      });
      setTimeout(() => router.push("/admin/products"), 600);
    } catch {
      setMessage({ type: "error", text: "Network error creating product." });
    } finally {
      setSaving(false);
    }
  };

  const selectedCategoryName =
    categories.find((c) => c.id === categoryId)?.name || "Uncategorized";

  return (
    <div className="space-y-6 pb-12">
      {/* Sticky Header + Step Indicator so Publish product stays visible while scrolling */}
      <div className="sticky top-16 z-10 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-2 pb-4 bg-[var(--admin-bg)] border-b border-[var(--admin-border)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)]">
              Add product
            </h1>
            <p className="text-sm text-[var(--admin-text-muted)]">
              Create and publish a new District19 product.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <AdminButton
              type="button"
              variant="secondary"
              isLoading={saving}
              onClick={() => void submitProduct(false)}
            >
              Save as draft
            </AdminButton>
            <AdminButton
              type="button"
              variant="primary"
              isLoading={saving}
              onClick={() => void submitProduct(true)}
            >
              Publish product
            </AdminButton>
          </div>
        </div>

        {/* 4-Step Interactive Progress Bar */}
        <div className="grid grid-cols-4 gap-3 sm:gap-4" role="tablist" aria-label="Product creation steps">
          {STEPS.map((step, idx) => {
            const isCurrent = idx === activeStepIndex;
            const isReached = idx <= activeStepIndex;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => jumpToStep(idx)}
                className="text-left space-y-2 group focus:outline-none"
              >
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    isCurrent
                      ? "bg-[var(--admin-accent)]"
                      : isReached
                        ? "bg-[var(--admin-accent)]/60"
                        : "bg-[var(--admin-border)] group-hover:bg-[var(--admin-border-strong)]"
                  }`}
                />
                <span
                  className={`text-xs font-medium block transition-colors ${
                    isCurrent
                      ? "text-[var(--admin-accent-text)] font-semibold"
                      : isReached
                        ? "text-[var(--admin-text)]"
                        : "text-[var(--admin-text-subtle)] group-hover:text-[var(--admin-text-muted)]"
                  }`}
                >
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {message && (
        <div
          style={{
            backgroundColor:
              message.type === "success"
                ? "var(--admin-badge-success-bg)"
                : "var(--admin-badge-danger-bg)",
            borderColor:
              message.type === "success"
                ? "var(--admin-badge-success-border)"
                : "var(--admin-badge-danger-border)",
            color:
              message.type === "success"
                ? "var(--admin-badge-success-text)"
                : "var(--admin-badge-danger-text)",
          }}
          className="p-4 rounded-[12px] border text-sm flex items-center gap-2"
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Details */}
          <div
            id="step-details"
            data-step-index={0}
            ref={(el) => {
              sectionRefs.current[0] = el;
            }}
            onFocusCapture={() => selectStepManually(0)}
            onClick={() => selectStepManually(0)}
            className="scroll-mt-44"
          >
            <AdminCard
              title="Basic information"
              className={activeStepIndex === 0 ? "ring-1 ring-[var(--admin-accent)]" : ""}
            >
              <div className="space-y-4">
                <AdminField label="Product name">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Column Tee, Rust Clay"
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Description">
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="240 GSM tee with a vertical column print."
                    className={adminTextareaClass}
                  />
                </AdminField>
              </div>
            </AdminCard>
          </div>

          {/* Step 2: Pricing */}
          <div
            id="step-pricing"
            data-step-index={1}
            ref={(el) => {
              sectionRefs.current[1] = el;
            }}
            onFocusCapture={() => selectStepManually(1)}
            onClick={() => selectStepManually(1)}
            className="scroll-mt-44"
          >
            <AdminCard
              title="Pricing"
              className={activeStepIndex === 1 ? "ring-1 ring-[var(--admin-accent)]" : ""}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <AdminField label="Selling price (₹)">
                  <input
                    type="number"
                    min={1}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Original price (₹)">
                  <input
                    type="number"
                    min={1}
                    value={compareAtPrice}
                    onChange={(e) => setCompareAtPrice(e.target.value)}
                    className={adminInputClass}
                  />
                </AdminField>
              </div>
            </AdminCard>
          </div>

          {/* Step 3: Stock */}
          <div
            id="step-stock"
            data-step-index={2}
            ref={(el) => {
              sectionRefs.current[2] = el;
            }}
            onFocusCapture={() => selectStepManually(2)}
            onClick={() => selectStepManually(2)}
            className="scroll-mt-44"
          >
            <AdminCard
              title="Stock and variants"
              className={activeStepIndex === 2 ? "ring-1 ring-[var(--admin-accent)]" : ""}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <AdminField label="SKU">
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="D19-CAT-106"
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Stock per size">
                  <input
                    type="number"
                    min={0}
                    value={stockPerSize}
                    onChange={(e) => setStockPerSize(e.target.value)}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Color">
                  <input
                    type="text"
                    value={colorName}
                    onChange={(e) => setColorName(e.target.value)}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Sizes">
                  <div className="flex flex-wrap gap-2">
                    {PRODUCT_SIZES.filter((s) =>
                      ["S", "M", "L", "XL", "XXL"].includes(s)
                    ).map((sz) => {
                      const active = selectedSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => toggleSize(sz)}
                          className={`h-11 min-w-[44px] px-3 rounded-[8px] text-xs font-semibold border transition-colors ${
                            active
                              ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] border-[var(--admin-accent)]"
                              : "bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] border-[var(--admin-border)] hover:text-[var(--admin-text)]"
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </AdminField>
              </div>
            </AdminCard>
          </div>
        </div>

        {/* Right Column: Step 4 Review & Media */}
        <div
          id="step-review"
          data-step-index={3}
          ref={(el) => {
            sectionRefs.current[3] = el;
          }}
          onFocusCapture={() => selectStepManually(3)}
          onClick={() => selectStepManually(3)}
          className="lg:col-span-4 space-y-6 scroll-mt-44"
        >
          <AdminCard
            title="Media and review"
            className={activeStepIndex === 3 ? "ring-1 ring-[var(--admin-accent)]" : ""}
          >
            <div className="space-y-4">
              <AdminField label="Product photo">
                <label className="flex flex-col items-center justify-center gap-2 h-44 rounded-[8px] border border-dashed border-[var(--admin-border-strong)] bg-[var(--admin-surface-2)] cursor-pointer hover:border-[var(--admin-accent)] transition-colors overflow-hidden relative">
                  {imageUrl ? (
                    <Image
                      src={imageUrl}
                      alt="Product preview"
                      fill
                      unoptimized
                      className="object-contain p-2"
                    />
                  ) : (
                    <>
                      <Upload className="w-5 h-5 text-[var(--admin-accent-text)]" />
                      <span className="text-xs font-medium text-[var(--admin-text-muted)]">
                        {uploading ? "Uploading..." : "Click to upload PNG / JPG"}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePhotoUpload(f);
                    }}
                  />
                </label>
              </AdminField>

              <AdminField label="Or image URL">
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className={adminInputClass}
                />
              </AdminField>

              <AdminField label="Category">
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={adminSelectClass}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </AdminField>

              <div className="pt-4 border-t border-[var(--admin-border)] space-y-2 text-xs">
                <div className="font-semibold text-[var(--admin-text)]">Ready to review</div>
                <div className="flex justify-between text-[var(--admin-text-muted)]">
                  <span>Title</span>
                  <span className="text-[var(--admin-text)] font-medium truncate max-w-[180px]">
                    {name.trim() || "Untitled product"}
                  </span>
                </div>
                <div className="flex justify-between text-[var(--admin-text-muted)]">
                  <span>Category</span>
                  <span className="text-[var(--admin-text)]">{selectedCategoryName}</span>
                </div>
                <div className="flex justify-between text-[var(--admin-text-muted)]">
                  <span>Price</span>
                  <span className="text-[var(--admin-text)] tabular-nums">₹{price || "0"}</span>
                </div>
                <div className="flex justify-between text-[var(--admin-text-muted)]">
                  <span>Sizes ({selectedSizes.length})</span>
                  <span className="text-[var(--admin-text)]">{selectedSizes.join(", ")}</span>
                </div>
              </div>
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
