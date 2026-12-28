import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Palette, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { designsApi } from "@/services/api";
import { AccountLayout } from "./AccountPages";

export default function SavedDesignsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-designs"],
    queryFn: () => designsApi.listDesigns(),
  });

  const designs = data?.data.designs ?? [];

  async function handleDelete(id: string) {
    try {
      await designsApi.deleteDesign(id);
      toast.success("Design removed.");
      queryClient.invalidateQueries({ queryKey: ["my-designs"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete design.");
    }
  }

  return (
    <AccountLayout activeTab="designs">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-black uppercase text-white">Saved Studio Designs</h2>
          <p className="text-xs text-[#A3A3A3]">
            Versioned Fabric.js artwork drafts ready to reopen or reorder.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/design/oversized-custom-blank">New Custom Tee</Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading designs...</div>
      ) : designs.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111111] p-10 text-center space-y-4">
          <Palette className="w-8 h-8 text-amber-400 mx-auto" />
          <p className="text-sm text-neutral-300">You have not saved any studio drafts yet.</p>
          <Button asChild size="sm">
            <Link to="/design/oversized-custom-blank">Open Design Studio</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {designs.map((design) => (
            <div
              key={design.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 flex gap-4 items-center"
            >
              <div className="w-20 h-24 rounded-lg bg-[#1A1A1A] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                {design.previewUrl ? (
                  <img src={design.previewUrl} alt={design.title} className="w-full h-full object-contain" />
                ) : (
                  <Palette className="w-6 h-6 text-neutral-600" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm font-bold text-white truncate">{design.title}</h3>
                <p className="text-[11px] font-mono text-neutral-400">
                  {design.garmentColor} · Size {design.garmentSize}
                </p>
                <p className="text-[10px] font-mono text-neutral-500">
                  Updated {new Date(design.updatedAt).toLocaleDateString("en-IN")}
                </p>
                <div className="pt-2 flex items-center gap-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link to={`/design/${design.productId}?designId=${design.id}`}>
                      Open <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                  <button
                    type="button"
                    aria-label="Delete design"
                    onClick={() => handleDelete(design.id)}
                    className="p-2 rounded border border-white/10 text-neutral-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountLayout>
  );
}
