"use client";

import React, { useEffect, useRef, useState } from "react";
import { Copy, Check, Upload, Trash2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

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
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", category === "ALL" ? "products" : category);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "x-district19-client": "admin" },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Upload failed.");
        return;
      }
      await loadMedia(category);
    } catch {
      setError("Network error uploading file.");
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Assets Library
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            MEDIA & PHOTOGRAPHY ({mediaItems.length})
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-[#141414] border border-[#2a2a2a] px-3 py-2 text-xs font-mono uppercase text-white"
          >
            <option value="ALL">ALL ASSETS</option>
            <option value="products">PRODUCTS</option>
            <option value="hero">HERO</option>
            <option value="banners">BANNERS</option>
            <option value="collections">COLLECTIONS</option>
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
          <Button
            variant="primary"
            size="md"
            isLoading={uploading}
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            <span>UPLOAD IMAGE</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-xs font-mono text-neutral-400">
          <RefreshCw className="w-4 h-4 animate-spin" /> LOADING MEDIA LIBRARY...
        </div>
      ) : mediaItems.length === 0 ? (
        <div className="p-10 bg-[#0E0E0E] border border-[#222] text-center text-xs font-mono text-neutral-400">
          No media assets stored yet. Upload PNG, JPEG, or WebP assets above.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {mediaItems.map((item) => (
            <div key={item.id} className="bg-[#0E0E0E] border border-[#222] overflow-hidden space-y-2 p-3 group">
              <div className="relative aspect-[4/5] bg-neutral-900 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono uppercase text-amber-400 font-bold">
                    {item.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-neutral-500 hover:text-red-400"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h4 className="text-xs font-bold uppercase text-white truncate">{item.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(item.url)}
                className="w-full py-1.5 bg-[#181818] hover:bg-white hover:text-black text-neutral-300 text-[11px] font-mono uppercase font-bold flex items-center justify-center gap-1.5 transition-colors border border-[#2a2a2a]"
              >
                {copiedUrl === item.url ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>COPIED URL!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>COPY URL</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
