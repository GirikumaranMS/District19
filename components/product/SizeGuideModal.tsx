"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SizeGuideModal({ isOpen, onClose }: SizeGuideModalProps) {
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
    <Modal isOpen={isOpen} onClose={onClose} title="DISTRICT19 SIZE GUIDE & MEASUREMENTS" maxWidth="lg">
      <div className="space-y-6 text-neutral-300">
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase font-mono tracking-wider text-neutral-400">
            Relaxed Oversized Streetwear Fit
          </p>
          {/* Unit Toggle */}
          <div className="flex items-center bg-[#181818] border border-[#2a2a2a] p-0.5">
            <button
              onClick={() => setUnit("inches")}
              className={`px-3 py-1 text-xs font-mono font-bold transition-colors ${
                unit === "inches" ? "bg-white text-black" : "text-neutral-400 hover:text-white"
              }`}
            >
              INCHES
            </button>
            <button
              onClick={() => setUnit("cm")}
              className={`px-3 py-1 text-xs font-mono font-bold transition-colors ${
                unit === "cm" ? "bg-white text-black" : "text-neutral-400 hover:text-white"
              }`}
            >
              CM
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-[#262626]">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#181818] text-white border-b border-[#262626]">
              <tr>
                <th className="p-3">SIZE</th>
                <th className="p-3">CHEST</th>
                <th className="p-3">LENGTH</th>
                <th className="p-3">SHOULDER</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222222]">
              {sizeChart.map((row) => (
                <tr key={row.size} className="hover:bg-[#161616] transition-colors">
                  <td className="p-3 font-bold text-white">{row.size}</td>
                  <td className="p-3 text-neutral-300">{unit === "inches" ? row.chestIn : row.chestCm}</td>
                  <td className="p-3 text-neutral-300">{unit === "inches" ? row.lengthIn : row.lengthCm}</td>
                  <td className="p-3 text-neutral-300">{unit === "inches" ? row.shoulderIn : row.shoulderCm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Measurement Tips */}
        <div className="bg-[#141414] border border-[#222222] p-4 space-y-2 text-xs">
          <h5 className="font-bold uppercase tracking-wider text-white">How to Measure for Streetwear Fit:</h5>
          <ul className="space-y-1 text-neutral-400 list-disc list-inside">
            <li><strong>Chest:</strong> Measure around the fullest part of your chest, keeping tape horizontal.</li>
            <li><strong>Length:</strong> Measure from highest point of shoulder to bottom hem.</li>
            <li><strong>Fit Tip:</strong> Our T-shirts feature an intentional relaxed dropped shoulder. Order your normal size for standard streetwear drape, or size down for regular fit.</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
