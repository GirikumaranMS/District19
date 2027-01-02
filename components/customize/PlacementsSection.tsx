"use client";

import React from "react";
import { AlertCircle, Check, Rotate3d } from "lucide-react";
import {
  PLACEMENT_KEYS,
  getPlacementPreset,
  isSleevePlacement,
  type GarmentKind,
  type PlacementKey,
} from "@/lib/customizer/config";
import { getPlacementPrice, isPlacementEnabled, type PrintPricingEntry } from "@/lib/customizer/pricing";
import type { SleevePrintsConfig } from "@/config/garments";

interface SizeOption {
  size: string;
  available: number;
  inStock: boolean;
}

interface PlacementsSectionProps {
  garmentKind: GarmentKind;
  garmentName: string;
  activePlacements: PlacementKey[];
  pendingRemoveKey: PlacementKey | null;
  printPricing: PrintPricingEntry[];
  sleeveConfig: SleevePrintsConfig;
  sizes?: SizeOption[];
  selectedSize?: string;
  onSelectSize?: (size: string) => void;
  onOutOfStockSize?: (size: string) => void;
  onTogglePlacement: (key: PlacementKey) => void;
  onConfirmRemove: (key: PlacementKey) => void;
  onUndoRemove: () => void;
  onSelectBothSleeves: () => void;
  onPreview360Sleeve: (key: PlacementKey) => void;
}

export function PlacementsSection({
  garmentKind,
  garmentName,
  activePlacements,
  pendingRemoveKey,
  printPricing,
  sleeveConfig,
  sizes,
  selectedSize,
  onSelectSize,
  onOutOfStockSize,
  onTogglePlacement,
  onConfirmRemove,
  onUndoRemove,
  onSelectBothSleeves,
  onPreview360Sleeve,
}: PlacementsSectionProps) {
  const backPrintPrice = getPlacementPrice("back", printPricing);
  const sleeveAvailable =
    sleeveConfig.enabled && Boolean(sleeveConfig.leftPrintArea || sleeveConfig.rightPrintArea);
  const bundlePrice = sleeveConfig.bundlePrice;
  const bothSleevesSelected =
    activePlacements.includes("left_sleeve") && activePlacements.includes("right_sleeve");
  const isCustomSizeUnticked = !activePlacements.includes("front_custom");

  const renderPlacementCard = (key: PlacementKey, compact = false) => {
    const preset = getPlacementPreset(key, garmentKind);
    const active = activePlacements.includes(key);
    const price = getPlacementPrice(key, printPricing);
    const isConfirming = pendingRemoveKey === key;
    const isSleeve = isSleevePlacement(key);

    return (
      <div key={key} className="space-y-1.5 min-w-0">
        <button
          type="button"
          onClick={() => onTogglePlacement(key)}
          className={`w-full h-full flex items-center justify-between gap-2 ${
            compact ? "p-3" : "p-3.5"
          } rounded-xl border cursor-pointer transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${
            active
              ? "border-black bg-neutral-50/80 shadow-sm"
              : "border-neutral-200 bg-white hover:border-neutral-300"
          }`}
          aria-pressed={active}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-4 h-4 rounded flex items-center justify-center transition-colors shrink-0 ${
                active ? "bg-black text-white" : "border border-neutral-300"
              }`}
            >
              {active && <Check className="w-3 h-3" />}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-neutral-900 block truncate">
                {preset.label}
              </span>
              <span className="text-[10px] text-neutral-500 block truncate">{preset.sizeNote}</span>
            </div>
          </div>
          {price > 0 && (
            <span className="text-xs shrink-0 font-bold text-neutral-900">+₹{price}</span>
          )}
        </button>

        {isSleeve && active && (
          <div className="flex items-center justify-end px-1">
            <button
              type="button"
              onClick={() => onPreview360Sleeve(key)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 hover:text-black underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded"
            >
              <Rotate3d className="w-3 h-3" />
              <span>Preview 360°</span>
            </button>
          </div>
        )}

        {isConfirming && (
          <div
            role="alertdialog"
            aria-label={`Confirm remove ${preset.label}`}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950"
          >
            <span>
              Remove <strong>{preset.label}</strong>? Its artwork will be removed.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onConfirmRemove(key)}
                className="px-2.5 py-1 rounded-lg bg-black text-white text-[11px] font-bold hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                Remove
              </button>
              <button
                type="button"
                onClick={onUndoRemove}
                className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 text-neutral-800 text-[11px] font-bold hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                Undo
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-black">04 PRINTS (OPTIONAL)</h3>
        <span className="text-xs font-semibold text-neutral-500">
          {activePlacements.length} selected
        </span>
      </div>

      <p className="text-xs text-neutral-500 leading-relaxed">
        All print placements are optional. Tick what you want customized or leave everything unticked
        for a plain garment{backPrintPrice > 0 ? ` (back print +₹${backPrintPrice})` : ""}.
      </p>

      {activePlacements.length === 0 && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 p-3 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 text-neutral-600 shrink-0" />
          <span>No customization selected — your garment will be delivered plain, or tick any option below.</span>
        </div>
      )}

      {(["front", "back", "side"] as const).map((side) => {
        const sideKeys = PLACEMENT_KEYS.filter(
          (k) => getPlacementPreset(k, garmentKind).side === side && isPlacementEnabled(k, printPricing)
        );
        if (sideKeys.length === 0) return null;

        const hasFrontCustom = side === "front" && sideKeys.includes("front_custom");
        const chestAndBrandKeys =
          side === "front"
            ? sideKeys.filter((k) => k === "chest" || k === "brand_logo")
            : [];
        const otherFrontKeys =
          side === "front"
            ? sideKeys.filter((k) => k !== "front_custom" && k !== "chest" && k !== "brand_logo")
            : [];

        return (
          <div key={side} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400 block">
                {side.toUpperCase()}
              </span>
              {side === "side" &&
                sleeveAvailable &&
                typeof bundlePrice === "number" &&
                bundlePrice > 0 &&
                !bothSleevesSelected && (
                  <button
                    type="button"
                    onClick={onSelectBothSleeves}
                    className="text-[11px] font-bold text-black underline underline-offset-2 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded"
                  >
                    Both sleeves (+₹{bundlePrice})
                  </button>
                )}
            </div>

            {side === "side" && !sleeveAvailable ? (
              <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-500">
                Sleeve printing is unavailable for {garmentName} (no sleeve print area configured).
              </div>
            ) : side === "front" ? (
              <div className="space-y-2">
                {hasFrontCustom && renderPlacementCard("front_custom")}
                {chestAndBrandKeys.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 items-stretch">
                    {chestAndBrandKeys.map((key) => renderPlacementCard(key, true))}
                  </div>
                )}
                {otherFrontKeys.map((key) => renderPlacementCard(key))}
              </div>
            ) : side === "side" ? (
              <div className="grid grid-cols-2 gap-2 items-stretch">
                {sideKeys.map((key) => renderPlacementCard(key, true))}
              </div>
            ) : (
              <div className="space-y-2">
                {sideKeys.map((key) => renderPlacementCard(key))}
              </div>
            )}

            {side === "front" &&
              isCustomSizeUnticked &&
              sizes &&
              sizes.length > 0 &&
              onSelectSize && (
                <div className="mt-2 p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-900">
                      Choose a standard size
                    </span>
                    {selectedSize && (
                      <span className="text-[11px] font-semibold text-neutral-600">
                        Selected: {selectedSize}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-600">
                    Custom size is unticked — pick your standard fit size below.
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {sizes.map((s) => {
                      const isSel = selectedSize === s.size;
                      return (
                        <button
                          key={s.size}
                          type="button"
                          onClick={() => {
                            if (!s.inStock) {
                              onOutOfStockSize?.(s.size);
                            } else {
                              onSelectSize(s.size);
                            }
                          }}
                          className={`py-2 rounded-full border text-xs font-bold transition-all ${
                            isSel
                              ? "bg-black text-white border-black shadow-sm"
                              : s.inStock
                                ? "bg-white text-neutral-800 border-neutral-200 hover:border-neutral-400"
                                : "bg-neutral-100 text-neutral-400 border-neutral-200 opacity-60"
                          }`}
                          aria-pressed={isSel}
                        >
                          {s.size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
          </div>
        );
      })}
    </div>
  );
}
