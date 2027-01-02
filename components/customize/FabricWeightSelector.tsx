"use client";

import React, { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  formatWeightPriceDelta,
  getWeightDashCount,
  getWeightTierLabel,
  isWeightAvailableForColor,
  type FabricWeightOption,
} from "@/config/garments";

interface FabricWeightSelectorProps {
  garmentSlug: string;
  options: FabricWeightOption[];
  selectedGsm: number;
  selectedColorName?: string | null;
  unavailableWeightsByColor?: Record<string, number[]>;
  notice?: string | null;
  onSelect: (gsm: number) => void;
}

function buildWeightAriaLabel(
  gsm: number,
  tier: string,
  priceDelta: number,
  isDefault: boolean,
  isUnavailable: boolean
): string {
  if (isUnavailable) {
    return `${gsm} GSM, ${tier}, unavailable`;
  }
  if (isDefault) {
    return `${gsm} GSM, ${tier}, +0 rupees`;
  }
  if (priceDelta < 0) {
    return `${gsm} GSM, ${tier}, minus ${Math.abs(priceDelta)} rupees`;
  }
  return `${gsm} GSM, ${tier}, plus ${priceDelta} rupees`;
}

export function FabricWeightSelector({
  garmentSlug,
  options,
  selectedGsm,
  selectedColorName,
  unavailableWeightsByColor,
  notice,
  onSelect,
}: FabricWeightSelectorProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const resolvedStates = options.map((w) => {
    const colorOk = isWeightAvailableForColor(
      garmentSlug,
      w.gsm,
      selectedColorName,
      unavailableWeightsByColor
    );
    const available = w.enabled && colorOk;
    return { option: w, available };
  });

  const enabledIndices = resolvedStates
    .map((entry, idx) => (entry.available ? idx : -1))
    .filter((idx) => idx >= 0);

  const handleRadioKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    if (enabledIndices.length === 0) return;

    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      const target = resolvedStates[currentIdx];
      if (target?.available) onSelect(target.option.gsm);
      return;
    }

    const pos = enabledIndices.indexOf(currentIdx);
    let nextPos = pos;

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      nextPos = pos === -1 ? 0 : (pos + 1) % enabledIndices.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      nextPos = pos === -1 ? enabledIndices.length - 1 : (pos - 1 + enabledIndices.length) % enabledIndices.length;
    } else {
      return;
    }

    const nextIdx = enabledIndices[nextPos];
    const nextEntry = resolvedStates[nextIdx];
    if (nextEntry?.available) {
      onSelect(nextEntry.option.gsm);
      radioRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="scroll-mt-24 bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-black">03 FABRIC WEIGHT</h3>
        <span className="text-xs font-semibold text-neutral-500">
          {selectedGsm} GSM · {getWeightTierLabel(selectedGsm, garmentSlug)}
        </span>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="px-3 py-2 rounded-lg bg-neutral-100 border border-neutral-200 text-[11px] font-medium text-neutral-700"
        >
          {notice}
        </div>
      )}

      <div
        role="radiogroup"
        aria-label="Fabric weight options"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        {resolvedStates.map(({ option: w, available }, idx) => {
          const isSelected = selectedGsm === w.gsm && available;
          const tier = getWeightTierLabel(w.gsm, garmentSlug);
          const activeBars = getWeightDashCount(w.gsm, garmentSlug, options);
          const priceLabel = available
            ? formatWeightPriceDelta(w.priceDelta, w.isDefault)
            : "Unavailable";

          return (
            <button
              key={w.gsm}
              ref={(el) => {
                radioRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-disabled={!available}
              aria-label={buildWeightAriaLabel(w.gsm, tier, w.priceDelta, w.isDefault, !available)}
              disabled={!available}
              onClick={() => available && onSelect(w.gsm)}
              onKeyDown={(e) => handleRadioKeyDown(e, idx)}
              className={`scroll-mt-24 text-left rounded-xl p-4 space-y-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${
                !available
                  ? "border border-neutral-200 opacity-55 cursor-not-allowed bg-neutral-50"
                  : isSelected
                    ? "bg-white border-2 border-black shadow-sm"
                    : "bg-white border border-neutral-200 hover:border-neutral-400"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-black">{w.gsm} GSM</span>
                <span
                  className={`text-xs font-mono font-bold ${
                    !available
                      ? "text-neutral-400"
                      : w.isDefault
                        ? "text-emerald-700"
                        : "text-neutral-900"
                  }`}
                >
                  {priceLabel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex gap-1" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className={`w-3 h-1 rounded-full ${i < activeBars ? "bg-black" : "bg-neutral-300"}`}
                    />
                  ))}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-700">
                  {tier}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 leading-relaxed">{w.description}</p>
            </button>
          );
        })}
      </div>

      {/* Accordion Disclosure: Not sure which weight? */}
      <div className="border-t border-neutral-100 pt-2">
        <button
          type="button"
          aria-expanded={guideOpen}
          aria-controls="fabric-weight-guide-panel"
          onClick={() => setGuideOpen((open) => !open)}
          className="w-full flex items-center justify-between py-1.5 text-left text-[11px] font-bold text-neutral-700 hover:text-black transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          <span>Not sure which weight?</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-neutral-500 transition-transform duration-200 ${
              guideOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
        {guideOpen && (
          <div
            id="fabric-weight-guide-panel"
            className="mt-2 rounded-xl bg-neutral-50 border border-neutral-200/80 p-3 space-y-1.5 text-[11px] text-neutral-600 leading-relaxed"
          >
            <div>
              <strong className="text-neutral-900">Lighter GSM:</strong> Softer handfeel and cooler for warm-weather wear.
            </div>
            <div>
              <strong className="text-neutral-900">Heavier GSM:</strong> More structured drape, warmer, and holds a boxy shape.
            </div>
            <div>
              <strong className="text-neutral-900">Print tip:</strong> Heavier fabric usually suits larger, ink-dense prints better.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
