import React from "react";
import { Eye, Redo2, Save, ShoppingBag, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Product } from "@/types/domain";
import { useStudioStore } from "../stores/studio-store";
import type { PrintSurface } from "../types/studio.types";
import { PRINT_ZONES } from "../utils/print-area";

interface TopToolbarProps {
  products: Product[];
  activeProductId: string;
  onSelectProduct: (productId: string) => void;
  onSwitchSurface: (surface: PrintSurface) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveDraft: () => void;
  onPreview: () => void;
  onAddToCart: () => void;
  isSaving: boolean;
  unitPriceInr: number;
}

const SURFACES: Array<{ id: PrintSurface; short: string }> = [
  { id: "front", short: "Front" },
  { id: "back", short: "Back" },
  { id: "left_sleeve", short: "L. Sleeve" },
  { id: "right_sleeve", short: "R. Sleeve" },
];

export function TopToolbar({
  products,
  activeProductId,
  onSelectProduct,
  onSwitchSurface,
  onUndo,
  onRedo,
  onSaveDraft,
  onPreview,
  onAddToCart,
  isSaving,
  unitPriceInr,
}: TopToolbarProps) {
  const activeSurface = useStudioStore((s) => s.activeSurface);
  const title = useStudioStore((s) => s.title);
  const setTitle = useStudioStore((s) => s.setTitle);
  const canUndo = useStudioStore((s) => s.historyBySurface[activeSurface].past.length > 0);
  const canRedo = useStudioStore((s) => s.historyBySurface[activeSurface].future.length > 0);
  const currentVersionNumber = useStudioStore((s) => s.currentVersionNumber);

  return (
    <header className="border-b border-white/15 bg-[#111111] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      {/* Left: Garment selector + design title */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Select garment blank"
          value={activeProductId}
          onChange={(e) => onSelectProduct(e.target.value)}
          className="px-3 py-1.5 rounded bg-[#1A1A1A] border border-white/15 text-xs font-mono text-white focus:border-amber-400 outline-none"
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (₹{p.basePriceInr})
            </option>
          ))}
        </select>

        <input
          aria-label="Design draft title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="px-3 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white w-44 sm:w-56 focus:border-amber-400 outline-none"
          placeholder="Untitled Design"
        />

        {currentVersionNumber && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-400/15 text-amber-400 border border-amber-400/30">
            v{currentVersionNumber}
          </span>
        )}
      </div>

      {/* Center: Print Surface Views */}
      <div className="flex items-center gap-1 rounded-lg bg-[#0A0A0A] p-1 border border-white/10">
        {SURFACES.map((s) => {
          const active = activeSurface === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSwitchSurface(s.id)}
              title={PRINT_ZONES[s.id].label}
              className={`px-2.5 py-1 rounded text-[11px] font-mono uppercase tracking-wider transition-colors ${
                active
                  ? "bg-amber-400 text-black font-bold"
                  : "text-neutral-300 hover:text-white"
              }`}
            >
              {s.short}
            </button>
          );
        })}
      </div>

      {/* Right: Undo, Redo, Save, Preview, Add to Bag */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded border border-white/15 bg-[#1A1A1A]">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Undo"
            className="p-1.5 text-neutral-200 hover:text-amber-400 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Redo"
            className="p-1.5 text-neutral-200 hover:text-amber-400 disabled:opacity-35 border-l border-white/10"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <Button type="button" variant="secondary" size="sm" onClick={onSaveDraft} disabled={isSaving}>
          <Save className="w-3.5 h-3.5" />
          {isSaving ? "Saving..." : "Save"}
        </Button>

        <Button type="button" variant="outline" size="sm" onClick={onPreview}>
          <Eye className="w-3.5 h-3.5" /> Preview
        </Button>

        <Button type="button" size="sm" onClick={onAddToCart} disabled={isSaving}>
          <ShoppingBag className="w-3.5 h-3.5" /> Add · ₹{unitPriceInr.toLocaleString("en-IN")}
        </Button>
      </div>
    </header>
  );
}
