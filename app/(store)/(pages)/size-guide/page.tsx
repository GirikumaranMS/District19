"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Ruler, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function SizeGuidePage() {
  const [unit, setUnit] = useState<"inches" | "cm">("inches");

  const sizeChart = [
    { size: "XS", chestIn: '38"', lengthIn: '26"', shoulderIn: '17"', chestCm: "96 cm", lengthCm: "66 cm", shoulderCm: "43 cm" },
    { size: "S", chestIn: '40"', lengthIn: '27"', shoulderIn: '18"', chestCm: "101 cm", lengthCm: "68 cm", shoulderCm: "45 cm" },
    { size: "M", chestIn: '42"', lengthIn: '28"', shoulderIn: '19"', chestCm: "106 cm", lengthCm: "71 cm", shoulderCm: "48 cm" },
    { size: "L", chestIn: '44"', lengthIn: '29"', shoulderIn: '20"', chestCm: "111 cm", lengthCm: "73 cm", shoulderCm: "50 cm" },
    { size: "XL", chestIn: '46"', lengthIn: '30"', shoulderIn: '21"', chestCm: "116 cm", lengthCm: "76 cm", shoulderCm: "53 cm" },
    { size: "XXL", chestIn: '48"', lengthIn: '31"', shoulderIn: '22"', chestCm: "121 cm", lengthCm: "78 cm", shoulderCm: "55 cm" },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-[#222] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Fit Specifications
          </span>
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white mt-1">
            SIZE GUIDE & CHART
          </h1>
        </div>

        {/* Unit Toggle */}
        <div className="flex items-center bg-[#181818] border border-[#2a2a2a] p-0.5 self-start sm:self-auto">
          <button
            onClick={() => setUnit("inches")}
            className={`px-4 py-1.5 text-xs font-mono font-bold transition-colors ${
              unit === "inches" ? "bg-white text-black" : "text-neutral-400 hover:text-white"
            }`}
          >
            INCHES
          </button>
          <button
            onClick={() => setUnit("cm")}
            className={`px-4 py-1.5 text-xs font-mono font-bold transition-colors ${
              unit === "cm" ? "bg-white text-black" : "text-neutral-400 hover:text-white"
            }`}
          >
            CM
          </button>
        </div>
      </div>

      {/* Chart Table */}
      <div className="overflow-x-auto border border-[#262626] bg-[#0E0E0E]">
        <table className="w-full text-left text-xs sm:text-sm font-mono">
          <thead className="bg-[#181818] text-white border-b border-[#262626]">
            <tr>
              <th className="p-4">SIZE</th>
              <th className="p-4">CHEST WIDTH</th>
              <th className="p-4">BODY LENGTH</th>
              <th className="p-4">SHOULDER WIDTH</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#222]">
            {sizeChart.map((row) => (
              <tr key={row.size} className="hover:bg-[#161616] transition-colors">
                <td className="p-4 font-bold text-white text-base">{row.size}</td>
                <td className="p-4 text-neutral-300">{unit === "inches" ? row.chestIn : row.chestCm}</td>
                <td className="p-4 text-neutral-300">{unit === "inches" ? row.lengthIn : row.lengthCm}</td>
                <td className="p-4 text-neutral-300">{unit === "inches" ? row.shoulderIn : row.shoulderCm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Measurement Instructions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-2">
          <h4 className="text-xs font-bold uppercase text-white tracking-wider">1. Chest Measurement</h4>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Wrap the measuring tape horizontally around the fullest part of your chest, under the armpits.
          </p>
        </div>
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-2">
          <h4 className="text-xs font-bold uppercase text-white tracking-wider">2. Body Length</h4>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Measure from the highest point of your shoulder seam down to the bottom hemline.
          </p>
        </div>
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-2">
          <h4 className="text-xs font-bold uppercase text-white tracking-wider">3. Shoulder Drop</h4>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Our tees feature dropped shoulder seams for a relaxed drape. Choose true size for intended fit.
          </p>
        </div>
      </div>

      <div className="text-center pt-8">
        <Link href="/shop">
          <Button variant="primary" size="lg" className="text-xs tracking-widest px-8">
            FIND YOUR FIT IN SHOP
          </Button>
        </Link>
      </div>
    </div>
  );
}
