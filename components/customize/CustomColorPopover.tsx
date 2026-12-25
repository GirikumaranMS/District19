"use client";

import React, { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { Pipette, X } from "lucide-react";
import {
  formatCustomColorName,
  loadRecentCustomColors,
  nearestColorName,
  normalizeHexColor,
  saveRecentCustomColor,
  STRICT_HEX_REGEX,
  type StudioColorOption,
} from "@/lib/customizer/colors";

interface CustomColorPopoverProps {
  isOpen: boolean;
  initialHex: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onApply: (color: StudioColorOption) => void;
}

interface EyeDropperResult {
  sRGBHex: string;
}

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<EyeDropperResult> };
  }
}

export default function CustomColorPopover({
  isOpen,
  initialHex,
  triggerRef,
  onClose,
  onApply,
}: CustomColorPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const hexInputRef = useRef<HTMLInputElement>(null);

  const [pickerHex, setPickerHex] = useState<string>(normalizeHexColor(initialHex) || "#3A5F4B");
  const [hexInput, setHexInput] = useState<string>(normalizeHexColor(initialHex) || "#3A5F4B");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [eyeDropperSupported, setEyeDropperSupported] = useState(false);

  useEffect(() => {
    setRecentColors(loadRecentCustomColors());
    setEyeDropperSupported(typeof window !== "undefined" && typeof window.EyeDropper === "function");
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const norm = normalizeHexColor(initialHex) || "#3A5F4B";
    setPickerHex(norm);
    setHexInput(norm);
    setErrorMsg("");

    const timer = window.setTimeout(() => {
      hexInputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [isOpen, initialHex]);

  // Escape, outside click, and focus trap inside popover
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        triggerRef.current?.focus();
        return;
      }
      if (e.key === "Tab" && popoverRef.current) {
        const focusables = Array.from(
          popoverRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) return null;

  const handlePickerChange = (next: string) => {
    const upper = next.toUpperCase();
    setPickerHex(upper);
    setHexInput(upper);
    setErrorMsg("");
  };

  const handleHexInputChange = (val: string) => {
    const raw = val.startsWith("#") ? val : `#${val}`;
    setHexInput(raw.toUpperCase());
    if (STRICT_HEX_REGEX.test(raw.trim())) {
      setPickerHex(raw.trim().toUpperCase());
      setErrorMsg("");
    }
  };

  const handleApplyHex = (hexCandidate: string) => {
    const cleaned = hexCandidate.trim().toUpperCase();
    if (!STRICT_HEX_REGEX.test(cleaned)) {
      setErrorMsg("Enter a valid 6-digit hex code (e.g. #3A5F4B).");
      return;
    }
    const nextRecents = saveRecentCustomColor(cleaned);
    setRecentColors(nextRecents);
    onApply({
      hex: cleaned,
      name: formatCustomColorName(cleaned),
      isCustom: true,
    });
    onClose();
    triggerRef.current?.focus();
  };

  const handleEyeDropper = async () => {
    if (!window.EyeDropper) return;
    try {
      const eye = new window.EyeDropper();
      const res = await eye.open();
      if (res?.sRGBHex) {
        handlePickerChange(res.sRGBHex);
      }
    } catch {
      /* user cancelled eyedropper */
    }
  };

  const previewName = nearestColorName(pickerHex);

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-modal="true"
      aria-label="Choose custom garment colour"
      className="mt-3 p-4 rounded-2xl border border-neutral-200 bg-white shadow-xl space-y-3.5 max-w-[320px] z-30 relative"
    >
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-900 block">
            Custom Blank Shade
          </span>
          <span className="text-[11px] text-neutral-500">
            Nearest match: <strong className="text-neutral-800">{previewName}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose();
            triggerRef.current?.focus();
          }}
          aria-label="Close colour picker"
          className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-full text-neutral-500 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Saturation / Lightness / Hue Canvas Picker */}
      <div className="w-full [&_.react-colorful]:!w-full [&_.react-colorful]:!h-[168px]">
        <HexColorPicker color={pickerHex} onChange={handlePickerChange} />
      </div>

      {/* Hex Input + EyeDropper */}
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-lg border border-neutral-300 shrink-0"
          style={{ backgroundColor: pickerHex }}
        />
        <input
          ref={hexInputRef}
          type="text"
          value={hexInput}
          maxLength={7}
          onChange={(e) => handleHexInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleApplyHex(hexInput);
            }
          }}
          placeholder="#3A5F4B"
          aria-label="Hex colour code"
          className="flex-1 min-w-0 min-h-[44px] px-3 rounded-lg border border-neutral-300 text-xs font-mono uppercase text-neutral-900 focus:outline-none focus:border-black"
        />
        {eyeDropperSupported && (
          <button
            type="button"
            onClick={handleEyeDropper}
            aria-label="Pick colour from screen"
            title="Pick colour from screen"
            className="min-w-[44px] min-h-[44px] rounded-lg border border-neutral-300 hover:border-black inline-flex items-center justify-center text-neutral-700 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <Pipette className="w-4 h-4" />
          </button>
        )}
      </div>

      <div aria-live="polite" className="min-h-[16px]">
        {errorMsg && <p className="text-[11px] text-red-600 font-medium">{errorMsg}</p>}
      </div>

      {/* Last 5 Custom Colours */}
      {recentColors.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
            Recent custom colours
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {recentColors.map((rc) => (
              <button
                key={rc}
                type="button"
                onClick={() => handlePickerChange(rc)}
                aria-label={`Select recent custom colour ${rc}`}
                title={rc}
                className={`min-w-[36px] min-h-[36px] rounded-full border transition-transform ${
                  pickerHex === rc ? "ring-2 ring-black ring-offset-2 scale-105" : "border-neutral-300 hover:scale-105"
                }`}
                style={{ backgroundColor: rc }}
              />
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => handleApplyHex(hexInput)}
        className="w-full min-h-[44px] rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        Use colour
      </button>
    </div>
  );
}
