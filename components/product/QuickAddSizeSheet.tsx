"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, Scissors } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export interface SizeOption {
  size: string;
  stock: number;
  variantId?: string;
  price?: number;
}

interface QuickAddSizeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  productName: string;
  productSlug: string;
  price: number;
  priorPrice?: number | null;
  sizes: SizeOption[];
  isCustomizable?: boolean;
  onSelectSize: (opt: SizeOption) => Promise<void> | void;
}

export function QuickAddSizeSheet({
  isOpen,
  onClose,
  productName,
  productSlug,
  price,
  priorPrice,
  sizes,
  isCustomizable,
  onSelectSize,
}: QuickAddSizeSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstFocus = sheetRef.current?.querySelector<HTMLElement>(
      "button:not([disabled]), a[href]"
    );
    firstFocus?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && sheetRef.current) {
        const focusable = Array.from(
          sheetRef.current.querySelectorAll<HTMLElement>(
            "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])"
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Select size for ${productName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetRef}
        className="w-full max-w-md bg-[#111111] border-t border-white/15 rounded-t-[12px] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#A3A3A3]">
              Quick Add · Select Size
            </p>
            <h3 className="text-base font-medium text-[#F5F5F5] truncate mt-0.5">{productName}</h3>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-sm font-semibold text-[#F5F5F5] tabular-nums">
                {formatCurrency(price)}
              </span>
              {priorPrice && priorPrice > price && (
                <span className="text-xs text-[#A3A3A3] line-through tabular-nums">
                  {formatCurrency(priorPrice)}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size picker"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[4px] bg-[#161616] text-[#A3A3A3] hover:text-[#F5F5F5] border border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {sizes.map((opt) => {
            const outOfStock = opt.stock <= 0;
            return (
              <button
                key={opt.size}
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  void onSelectSize(opt);
                  onClose();
                }}
                aria-label={outOfStock ? `Size ${opt.size} sold out` : `Add size ${opt.size} to bag`}
                className={`min-h-[44px] rounded-[4px] border text-[13px] font-mono uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  outOfStock
                    ? "border-white/10 bg-[#0A0A0A] text-[#737373] line-through cursor-not-allowed opacity-60"
                    : "border-white/15 bg-[#161616] text-[#F5F5F5] hover:border-amber-400 hover:bg-amber-400 hover:text-[#0A0A0A]"
                }`}
              >
                {opt.size}
              </button>
            );
          })}
        </div>

        {isCustomizable && (
          <Link
            href={`/customize?product=${encodeURIComponent(productSlug)}`}
            onClick={onClose}
            className="block"
          >
            <Button variant="secondary" size="md" className="w-full">
              <Scissors className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Customize this tee</span>
            </Button>
          </Link>
        )}
      </div>
    </div>,
    document.body
  );
}
