"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  DEFAULT_SIZE_CHART,
  formatSizeMeasurement,
  type SizeChartConfig,
} from "@/config/sizes";

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FitComparisonGraphic({
  regularLabel,
  oversizedLabel,
}: {
  regularLabel: string;
  oversizedLabel: string;
}) {
  return (
    <div
      data-store-keep-dark="true"
      className="rounded-xl bg-[#EAEAEA] text-neutral-900 border border-neutral-300 px-3 pt-4 pb-3 overflow-hidden"
    >
      <div className="grid grid-cols-[1fr_auto_1fr] items-center text-center gap-1 mb-2">
        <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-neutral-900">
          {regularLabel}
        </span>
        <span className="text-[11px] font-bold text-neutral-600 px-1">v/s</span>
        <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-neutral-900">
          {oversizedLabel}
        </span>
      </div>

      <svg
        viewBox="0 0 360 155"
        role="img"
        aria-label={`${regularLabel} versus ${oversizedLabel} comparison diagram showing dropped shoulder and wider sleeves`}
        className="w-full h-auto max-h-[165px] mx-auto block"
      >
        {/* Regular Fit Tee (Left) */}
        <g transform="translate(24, 12)">
          <path
            d="M36 10 L50 4 C54 12 68 12 72 4 L86 10 L114 34 L98 54 L86 42 L86 126 L36 126 L36 42 L24 54 L8 34 Z"
            fill="#525252"
            stroke="#262626"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M50 4 C54 15 68 15 72 4"
            fill="none"
            stroke="#262626"
            strokeWidth="2"
          />
          <line
            x1="36"
            y1="26"
            x2="36"
            y2="42"
            stroke="#A3A3A3"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <line
            x1="86"
            y1="26"
            x2="86"
            y2="42"
            stroke="#A3A3A3"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        </g>

        {/* Oversized Fit Tee (Right - dropped shoulder & wide sleeves) */}
        <g transform="translate(178, 8)">
          <path
            d="M42 10 L58 4 C62 12 78 12 82 4 L98 10 L134 44 L118 76 L98 58 L98 138 L42 138 L42 58 L22 76 L6 44 Z"
            fill="#525252"
            stroke="#171717"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M58 4 C62 15 78 15 82 4"
            fill="none"
            stroke="#171717"
            strokeWidth="2"
          />
          {/* Dropped shoulder seam + callout */}
          <line
            x1="98"
            y1="22"
            x2="112"
            y2="38"
            stroke="#D4D4D8"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />
          <path
            d="M114 18 Q128 24 115 35"
            fill="none"
            stroke="#171717"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />
          <text
            x="116"
            y="14"
            fontSize="7"
            fontWeight="700"
            fill="#171717"
            letterSpacing="0.3"
          >
            DROPPING
          </text>
          <text
            x="116"
            y="22"
            fontSize="7"
            fontWeight="700"
            fill="#171717"
            letterSpacing="0.3"
          >
            SHOULDER
          </text>
          {/* Wide sleeve callout */}
          <line
            x1="120"
            y1="72"
            x2="132"
            y2="78"
            stroke="#171717"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />
          <text
            x="118"
            y="89"
            fontSize="7"
            fontWeight="700"
            fill="#171717"
            letterSpacing="0.3"
          >
            WIDE
          </text>
          <text
            x="116"
            y="97"
            fontSize="7"
            fontWeight="700"
            fill="#171717"
            letterSpacing="0.3"
          >
            SLEEVES
          </text>
        </g>
      </svg>
    </div>
  );
}

export function SizeGuideModal({ isOpen, onClose }: SizeGuideModalProps) {
  const [unit, setUnit] = useState<"cm" | "inches">("cm");
  const [chart, setChart] = useState<SizeChartConfig>(DEFAULT_SIZE_CHART);

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data?.settings?.sizeChart?.rows?.length) {
          setChart({ ...DEFAULT_SIZE_CHART, ...data.settings.sizeChart });
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const rows = chart.rows?.length ? chart.rows : DEFAULT_SIZE_CHART.rows;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={chart.title || "OVERSIZED T-SHIRT"} maxWidth="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-[var(--admin-text-muted)]">
            {chart.subtitle || "Relaxed Oversized Streetwear Fit"}
          </p>
          {/* Unit Toggle */}
          <div className="inline-flex items-center rounded-full bg-[var(--admin-surface-2)] border border-[var(--admin-border)] p-0.5">
            <button
              type="button"
              onClick={() => setUnit("cm")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                unit === "cm"
                  ? "bg-amber-400 text-[#0A0A0A]"
                  : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              CM
            </button>
            <button
              type="button"
              onClick={() => setUnit("inches")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                unit === "inches"
                  ? "bg-amber-400 text-[#0A0A0A]"
                  : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              INCHES
            </button>
          </div>
        </div>

        {/* Clean Size Chart Table matching reference design */}
        <div className="overflow-x-auto rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]">
          <table className="w-full text-center text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text)]">
                <th className="py-3 px-2.5 font-semibold border-r border-[var(--admin-border)]">Size</th>
                <th className="py-3 px-2.5 font-semibold border-r border-[var(--admin-border)]">
                  Length ({unit === "cm" ? "cm" : "in"})
                </th>
                <th className="py-3 px-2.5 font-semibold border-r border-[var(--admin-border)]">
                  Chest ({unit === "cm" ? "cm" : "in"})
                </th>
                <th className="py-3 px-2.5 font-semibold">
                  Shoulder ({unit === "cm" ? "cm" : "in"})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {rows.map((row) => (
                <tr key={row.size} className="hover:bg-[var(--admin-surface-2)]/60 transition-colors">
                  <td className="py-3 px-2.5 font-bold text-[var(--admin-text)] border-r border-[var(--admin-border)]">
                    {row.size}
                  </td>
                  <td className="py-3 px-2.5 text-[var(--admin-text)] border-r border-[var(--admin-border)] tabular-nums">
                    {formatSizeMeasurement(row.frontLengthIn, unit)}
                  </td>
                  <td className="py-3 px-2.5 text-[var(--admin-text)] border-r border-[var(--admin-border)] tabular-nums">
                    {formatSizeMeasurement(row.chestIn, unit)}
                  </td>
                  <td className="py-3 px-2.5 text-[var(--admin-text)] tabular-nums">
                    {formatSizeMeasurement(row.acrossShoulderIn, unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Regular Fit vs Oversized Fit Comparison Visual */}
        {chart.showFitComparison !== false && (
          <FitComparisonGraphic
            regularLabel={chart.regularFitLabel || "REGULAR FIT"}
            oversizedLabel={chart.oversizedFitLabel || "OVERSIZED FIT"}
          />
        )}

        {/* Measurement Tips */}
        {chart.fitTip && (
          <div className="rounded-xl bg-[var(--admin-surface-2)] border border-[var(--admin-border)] p-3.5 text-xs text-[var(--admin-text-muted)] leading-relaxed">
            <strong className="text-[var(--admin-text)]">Fit Tip:</strong> {chart.fitTip}
          </div>
        )}
      </div>
    </Modal>
  );
}
