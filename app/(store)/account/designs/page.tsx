"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, Palette, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { saveStudioDraftToIdb } from "@/lib/customizer/draft-idb";

interface SavedDraftRow {
  id: string;
  draftKey: string;
  garmentSlug: string;
  colorName: string;
  colorHex: string;
  size: string;
  designJson: string;
  previewUrl?: string | null;
  updatedAt: string;
}

export default function SavedDesignsPage() {
  const router = useRouter();
  const [drafts, setDrafts] = useState<SavedDraftRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/studio/drafts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { drafts: [] }))
      .then((data) => setDrafts(Array.isArray(data.drafts) ? data.drafts : []))
      .catch(() => setDrafts([]))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (draftKey: string) => {
    setDrafts((prev) => prev.filter((d) => d.draftKey !== draftKey));
    await fetch(`/api/studio/drafts?draftKey=${encodeURIComponent(draftKey)}`, {
      method: "DELETE",
    }).catch(() => undefined);
  };

  const handleLoadInStudio = async (row: SavedDraftRow) => {
    try {
      const parsed = JSON.parse(row.designJson);
      await saveStudioDraftToIdb({
        ...parsed,
        draftKey: "active_draft",
      });
    } catch {
      // Ignore parse error
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222222] pb-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight text-white">
            Saved Studio Designs
          </h2>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Resume custom pieces you drafted or added to your bag.
          </p>
        </div>
        <Link href="/customize">
          <Button variant="primary" size="sm" className="bg-amber-400 text-black font-bold">
            Open Custom Studio
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs font-mono text-neutral-400 uppercase tracking-widest">
          Loading saved designs...
        </div>
      ) : drafts.length === 0 ? (
        <div className="py-12 text-center bg-[#141414] border border-[#222222] p-6 space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mx-auto text-amber-400">
            <Palette className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold uppercase text-white">No saved designs yet</p>
            <p className="text-xs text-neutral-400">
              Design an oversized tee, hoodie, or sweatshirt and it will autosave here.
            </p>
          </div>
          <Link href="/customize" className="inline-block">
            <Button variant="primary" size="sm">
              Start Designing
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {drafts.map((draft) => (
            <div
              key={draft.id}
              className="flex gap-4 p-4 bg-[#141414] border border-[#242424] rounded-2xl"
            >
              <div className="relative w-20 aspect-[4/5] rounded-xl bg-[#1a1a1a] border border-[#262626] overflow-hidden flex-shrink-0">
                <Image
                  src={draft.previewUrl || "/images/logo.png"}
                  alt={draft.garmentSlug}
                  fill
                  unoptimized
                  className="object-contain p-1"
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase text-white truncate">
                      {draft.garmentSlug.replace(/-/g, " ")}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void handleDelete(draft.draftKey)}
                      aria-label="Delete saved design"
                      className="text-neutral-400 hover:text-red-400 p-1 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] font-mono text-neutral-400 mt-0.5">
                    {draft.colorName} · Size {draft.size}
                  </p>
                  <p className="text-[10px] font-mono text-neutral-500 mt-1">
                    Updated {formatDate(draft.updatedAt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await handleLoadInStudio(draft);
                    router.push("/customize");
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 hover:underline self-start"
                >
                  <span>Edit in Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
