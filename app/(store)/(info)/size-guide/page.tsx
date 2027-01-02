"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import {
  DEFAULT_SIZE_CHART,
  formatSizeMeasurement,
  type SizeChartConfig,
} from "@/config/sizes";
import { FitComparisonGraphic } from "@/components/product/SizeGuideModal";

export default function SizeGuidePage() {
  const [unit, setUnit] = useState<"cm" | "inches">("cm");
  const [chart, setChart] = useState<SizeChartConfig>(DEFAULT_SIZE_CHART);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data?.settings?.sizeChart?.rows?.length) {
          setChart({ ...DEFAULT_SIZE_CHART, ...data.settings.sizeChart });
        }
      })
      .catch(() => {});
  }, []);

  const rows = chart.rows?.length ? chart.rows : DEFAULT_SIZE_CHART.rows;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[#222] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            {chart.subtitle || "Fit Specifications"}
          </span>
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white mt-1">
            {chart.title || "SIZE GUIDE & CHART"}
          </h1>
        </div>

        {/* Unit Toggle */}
        <div className="inline-flex items-center rounded-full bg-[#181818] border border-[#2a2a2a] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setUnit("cm")}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              unit === "cm" ? "bg-amber-400 text-[#0A0A0A]" : "text-neutral-400 hover:text-white"
            }`}
          >
            CM
          </button>
          <button
            type="button"
            onClick={() => setUnit("inches")}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              unit === "inches" ? "bg-amber-400 text-[#0A0A0A]" : "text-neutral-400 hover:text-white"
            }`}
          >
            INCHES
          </button>
        </div>
      </div>

      {/* Chart Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#262626] bg-[#0E0E0E]">
        <table className="w-full text-center text-xs sm:text-sm border-collapse">
          <thead className="bg-[#181818] text-white border-b border-[#262626]">
            <tr>
              <th className="p-4 border-r border-[#262626]">Size</th>
              <th className="p-4 border-r border-[#262626]">
                Length ({unit === "cm" ? "cm" : "in"})
              </th>
              <th className="p-4 border-r border-[#262626]">
                Chest ({unit === "cm" ? "cm" : "in"})
              </th>
              <th className="p-4">Shoulder ({unit === "cm" ? "cm" : "in"})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#222]">
            {rows.map((row) => (
              <tr key={row.size} className="hover:bg-[#161616] transition-colors">
                <td className="p-4 font-bold text-white text-base border-r border-[#222]">{row.size}</td>
                <td className="p-4 text-neutral-300 border-r border-[#222] tabular-nums">
                  {formatSizeMeasurement(row.frontLengthIn, unit)}
                </td>
                <td className="p-4 text-neutral-300 border-r border-[#222] tabular-nums">
                  {formatSizeMeasurement(row.chestIn, unit)}
                </td>
                <td className="p-4 text-neutral-300 tabular-nums">
                  {formatSizeMeasurement(row.acrossShoulderIn, unit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {chart.showFitComparison !== false && (
        <div className="max-w-lg mx-auto">
          <FitComparisonGraphic
            regularLabel={chart.regularFitLabel || "REGULAR FIT"}
            oversizedLabel={chart.oversizedFitLabel || "OVERSIZED FIT"}
          />
        </div>
      )}

      {/* Measurement Instructions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        <div className="p-6 rounded-2xl bg-[#0E0E0E] border border-[#222] space-y-2">
          <h4 className="text-xs font-bold uppercase text-white tracking-wider">1. Chest Measurement</h4>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Wrap the measuring tape horizontally around the fullest part of your chest, under the armpits.
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-[#0E0E0E] border border-[#222] space-y-2">
          <h4 className="text-xs font-bold uppercase text-white tracking-wider">2. Body Length</h4>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Measure from the highest point of your shoulder seam down to the bottom hemline.
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-[#0E0E0E] border border-[#222] space-y-2">
          <h4 className="text-xs font-bold uppercase text-white tracking-wider">3. Shoulder Drop</h4>
          <p className="text-xs text-neutral-400 leading-relaxed">
            {chart.fitTip ||
              "Our tees feature dropped shoulder seams for a relaxed drape. Choose true size for intended fit."}
          </p>
        </div>
      </div>

      <div className="text-center pt-4">
        <Link href="/shop">
          <Button variant="primary" size="lg" className="text-xs tracking-widest px-8">
            FIND YOUR FIT IN SHOP
          </Button>
        </Link>
      </div>
    </div>
  );
}
