"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Upload, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";
import { uploadImage } from "@/lib/storage/upload-client";
import { PRODUCT_SIZES, type ProductSize } from "@/config/sizes";

const STEPS = ["Details", "Pricing", "Stock", "Review"] as const;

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

  const activeStepIndex =
    name.trim() && description.trim()
      ? price && sku.trim()
        ? imageUrl
          ? 3
          : 2
        : 1
      : 0;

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
        text: publish ? "Product published to storefront." : "Product saved.",
      });
      setTimeout(() => router.push("/admin/products"), 600);
    } catch {
      setMessage({ type: "error", text: "Network error creating product." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Add product"
        actions={
          <AdminButton
            type="button"
            variant="primary"
            isLoading={saving}
            onClick={() => void submitProduct(true)}
          >
            Publish product
          </AdminButton>
        }
      />

      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-4 gap-4">
        {STEPS.map((label, idx) => {
          const filled = idx <= activeStepIndex;
          return (
            <div key={label} className="space-y-2">
              <div
                className={`h-1 rounded-full transition-colors ${
                  filled ? "bg-[var(--admin-accent)]" : "bg-[var(--admin-border)]"
                }`}
              />
              <span
                className={`text-xs font-medium block ${
                  filled ? "text-[var(--admin-text)]" : "text-[var(--admin-text-subtle)]"
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
            message.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
          }`}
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
          <AdminCard title="Basic information">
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

          <AdminCard title="Price and stock">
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
            </div>
          </AdminCard>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <AdminCard title="Media and options">
            <div className="space-y-4">
              <AdminField label="Product photo">
                <label className="flex flex-col items-center justify-center gap-2 h-44 rounded-lg border border-dashed border-[var(--admin-border-strong)] bg-[var(--admin-accent-soft)] cursor-pointer hover:opacity-90 transition-opacity overflow-hidden relative">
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
                      <span className="text-xs font-medium text-[var(--admin-accent-text)]">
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

              <AdminField label="Color">
                <input
                  type="text"
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  className={adminInputClass}
                />
              </AdminField>

              <AdminField label="Sizes">
                <div className="flex flex-wrap gap-1.5">
                  {PRODUCT_SIZES.filter((s) =>
                    ["S", "M", "L", "XL", "XXL"].includes(s)
                  ).map((sz) => {
                    const active = selectedSizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => toggleSize(sz)}
                        data-keep-white={active ? "true" : undefined}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? "bg-[var(--admin-accent)] text-white border-[var(--admin-accent)]"
                            : "bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] border-[var(--admin-border)]"
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </AdminField>

              <div className="pt-2">
                <AdminButton
                  type="button"
                  variant="secondary"
                  isLoading={saving}
                  onClick={() => void submitProduct(false)}
                  className="w-full"
                >
                  Save as draft
                </AdminButton>
              </div>
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
