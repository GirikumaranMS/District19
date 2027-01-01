"use client";

import React, { useEffect, useRef, useState } from "react";
import { Copy, Check, Upload, Trash2, RefreshCw } from "lucide-react";
import { uploadImage } from "@/lib/storage/upload-client";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  adminSelectClass,
} from "@/components/admin/AdminUI";

interface MediaRow {
  id: string;
  name: string;
  url: string;
  category: string;
  fileType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  createdAt: string;
}

export default function AdminMediaPage() {
  const [mediaItems, setMediaItems] = useState<MediaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState("ALL");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadMedia = async (cat = category) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/media?category=${encodeURIComponent(cat)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setMediaItems(data.items);
      } else {
        setError(data.message || "Failed to load media library.");
      }
    } catch {
      setError("Network error loading media.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMedia(category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 1500);
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadImage(file, "admin", {
        folder: category === "ALL" ? "products" : category,
      });
      if (uploaded.url) {
        await loadMedia(category);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error uploading file.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/media/${id}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin" },
      });
      if (res.ok) {
        await loadMedia(category);
      }
    } catch {}
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`Media library (${mediaItems.length})`}
        subtitle="Manage product photography, hero banners, and collection artwork."
        actions={
          <>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`${adminSelectClass} w-auto`}
            >
              <option value="ALL">All assets</option>
              <option value="products">Products</option>
              <option value="hero">Hero</option>
              <option value="banners">Banners</option>
              <option value="collections">Collections</option>
            </select>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                void handleUpload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <AdminButton
              type="button"
              variant="primary"
              isLoading={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="w-4 h-4" /> Upload image
            </AdminButton>
          </>
        }
      />

      {error && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <AdminCard>
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[var(--admin-text-muted)]">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading media library...
          </div>
        </AdminCard>
      ) : mediaItems.length === 0 ? (
        <AdminCard>
          <div className="py-12 text-center text-sm text-[var(--admin-text-muted)]">
            No media assets stored yet. Upload PNG, JPEG, or WebP assets above.
          </div>
        </AdminCard>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {mediaItems.map((item) => (
            <AdminCard key={item.id} noPadding className="overflow-hidden group">
              <div className="relative aspect-[4/5] bg-[var(--admin-surface-2)] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--admin-accent-text)] capitalize">
                    {item.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-[var(--admin-text-subtle)] hover:text-red-500"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h4 className="text-sm font-medium text-[var(--admin-text)] truncate">{item.name}</h4>
                <AdminButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopy(item.url)}
                  className="w-full"
                >
                  {copiedUrl === item.url ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" /> Copied URL
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy URL
                    </>
                  )}
                </AdminButton>
              </div>
            </AdminCard>
          ))}
        </div>
      )}
    </div>
  );
}
