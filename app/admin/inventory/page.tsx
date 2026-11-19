"use client";

import React, { useState, useEffect } from "react";
import { Search, Plus, Minus, Check, AlertCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export default function AdminInventoryPage() {
  const [variants, setVariants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/inventory");
      const data = await res.json();
      if (data.variants) setVariants(data.variants);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const handleStockUpdate = async (variantId: string, newStock: number) => {
    setUpdatingId(variantId);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, stock: Math.max(0, newStock) }),
      });
      if (res.ok) {
        setVariants((prev) =>
          prev.map((v) => (v.id === variantId ? { ...v, stock: Math.max(0, newStock) } : v))
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredVariants = variants.filter((v) =>
    v.sku.toLowerCase().includes(search.toLowerCase()) ||
    v.product?.name.toLowerCase().includes(search.toLowerCase()) ||
    v.colorName.toLowerCase().includes(search.toLowerCase()) ||
    v.size.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Stock Controller
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
          INVENTORY MANAGEMENT ({variants.length} SKUs)
        </h1>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="SEARCH SKUS, SIZES, OR COLORS..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[#111111] border border-[#222] pl-10 pr-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
        />
      </div>

      {/* Inventory Table */}
      <div className="border border-[#222] bg-[#0E0E0E] overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
            <tr>
              <th className="p-3">SKU CODE</th>
              <th className="p-3">PRODUCT</th>
              <th className="p-3">COLOR</th>
              <th className="p-3">SIZE</th>
              <th className="p-3">PRICE</th>
              <th className="p-3">AVAILABLE STOCK</th>
              <th className="p-3">STATUS</th>
              <th className="p-3 text-right">QUICK ADJUST</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1c1c1c]">
            {filteredVariants.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-neutral-500 font-mono">
                  No inventory variants match your search.
                </td>
              </tr>
            ) : (
              filteredVariants.map((v) => {
              const isLowStock = v.stock <= 15 && v.stock > 0;
              const isOut = v.stock <= 0;

              return (
                <tr key={v.id} className="hover:bg-[#141414] transition-colors">
                  <td className="p-3 font-bold text-white">{v.sku}</td>
                  <td className="p-3 text-neutral-300">{v.product?.name}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-neutral-700"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>{v.colorName}</span>
                    </div>
                  </td>
                  <td className="p-3 font-bold text-white">{v.size}</td>
                  <td className="p-3">{formatCurrency(v.price)}</td>
                  <td className="p-3 font-bold text-base">
                    <span className={isOut ? "text-red-400" : isLowStock ? "text-amber-400" : "text-white"}>
                      {v.stock}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 uppercase border ${
                        isOut
                          ? "bg-red-950 text-red-400 border-red-800"
                          : isLowStock
                          ? "bg-amber-950 text-amber-400 border-amber-800"
                          : "bg-emerald-950 text-emerald-400 border-emerald-800"
                      }`}
                    >
                      {isOut ? "OUT OF STOCK" : isLowStock ? "LOW STOCK" : "IN STOCK"}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1 border border-[#2a2a2a] bg-[#141414]">
                      <button
                        onClick={() => handleStockUpdate(v.id, v.stock - 5)}
                        disabled={updatingId === v.id}
                        className="p-1.5 hover:bg-[#222] text-neutral-400 hover:text-white"
                        title="-5 units"
                      >
                        -5
                      </button>
                      <button
                        onClick={() => handleStockUpdate(v.id, v.stock + 10)}
                        disabled={updatingId === v.id}
                        className="p-1.5 hover:bg-[#222] text-neutral-400 hover:text-white border-l border-[#2a2a2a]"
                        title="+10 units"
                      >
                        +10
                      </button>
                    </div>
                  </td>
                </tr>
              );
            }))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
