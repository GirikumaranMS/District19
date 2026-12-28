"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Search, Plus, Layers, Package } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { PRODUCT_SIZES, compareProductSizes } from "@/config/sizes";
import { GARMENT_LIST } from "@/config/garments";
import { PRESET_COLORS } from "@/lib/customizer/colors";

export default function AdminInventoryPage() {
  const [activeTab, setActiveTab] = useState<"skus" | "blanks">("skus");
  const [variants, setVariants] = useState<any[]>([]);
  const [blanks, setBlanks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  // Add / set stock form for Custom Studio blank sizes (XXS..5XL)
  const [blankGarment, setBlankGarment] = useState<string>(GARMENT_LIST[0].slug);
  const [blankGsm, setBlankGsm] = useState<number>(GARMENT_LIST[0].defaultWeightGsm);
  const [blankColor, setBlankColor] = useState<string>(PRESET_COLORS[1]?.name || "Black");
  const [blankSize, setBlankSize] = useState<string>("3XL");
  const [blankOnHand, setBlankOnHand] = useState<string>("25");
  const [savingBlank, setSavingBlank] = useState(false);

  const selectedGarmentCfg = useMemo(
    () => GARMENT_LIST.find((g) => g.slug === blankGarment) || GARMENT_LIST[0],
    [blankGarment]
  );

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const [skuRes, blankRes] = await Promise.all([
        fetch("/api/admin/inventory", { cache: "no-store" }),
        fetch("/api/admin/customizer/blanks", { cache: "no-store" }),
      ]);
      const skuData = await skuRes.json();
      if (skuData.variants) setVariants(skuData.variants);
      if (blankRes.ok) {
        const blankData = await blankRes.json();
        if (Array.isArray(blankData.blanks)) setBlanks(blankData.blanks);
      }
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
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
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

  const handleBlankStockUpdate = async (id: string, nextOnHand: number) => {
    setUpdatingId(id);
    try {
      const res = await fetch("/api/admin/customizer/blanks", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({ id, onHand: Math.max(0, nextOnHand) }),
      });
      const data = await res.json();
      if (res.ok && data.blank) {
        setBlanks((prev) => prev.map((b) => (b.id === id ? data.blank : b)));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddOrSetBlankSize = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBlank(true);
    setStatusMessage("");
    try {
      const qty = Math.max(0, parseInt(blankOnHand, 10) || 0);
      const res = await fetch("/api/admin/customizer/blanks", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          garmentSlug: blankGarment,
          gsm: blankGsm,
          colorName: blankColor,
          size: blankSize,
          onHand: qty,
        }),
      });
      const data = await res.json();
      if (res.ok && data.blank) {
        setStatusMessage(`Saved ${data.blank.garmentName} (${data.blank.colorName} · ${data.blank.gsm} GSM · ${data.blank.size}) stock = ${data.blank.onHand}.`);
        setBlanks((prev) => {
          const exists = prev.some((b) => b.id === data.blank.id);
          const next = exists
            ? prev.map((b) => (b.id === data.blank.id ? data.blank : b))
            : [...prev, data.blank];
          return next.sort(
            (a, b) =>
              a.garmentSlug.localeCompare(b.garmentSlug) ||
              a.gsm - b.gsm ||
              a.colorName.localeCompare(b.colorName) ||
              compareProductSizes(a.size, b.size)
          );
        });
      } else {
        setStatusMessage(data.message || "Could not update blank size stock.");
      }
    } catch (err) {
      console.error(err);
      setStatusMessage("Network error while saving blank stock.");
    } finally {
      setSavingBlank(false);
    }
  };

  const filteredVariants = useMemo(
    () =>
      variants
        .filter(
          (v) =>
            v.sku.toLowerCase().includes(search.toLowerCase()) ||
            v.product?.name.toLowerCase().includes(search.toLowerCase()) ||
            v.colorName.toLowerCase().includes(search.toLowerCase()) ||
            v.size.toLowerCase().includes(search.toLowerCase())
        )
        .sort(
          (a, b) =>
            (a.product?.name || a.sku).localeCompare(b.product?.name || b.sku) ||
            a.colorName.localeCompare(b.colorName) ||
            compareProductSizes(a.size, b.size)
        ),
    [variants, search]
  );

  const filteredBlanks = useMemo(
    () =>
      blanks
        .filter(
          (b) =>
            b.garmentName.toLowerCase().includes(search.toLowerCase()) ||
            b.colorName.toLowerCase().includes(search.toLowerCase()) ||
            b.size.toLowerCase().includes(search.toLowerCase()) ||
            String(b.gsm).includes(search.trim())
        )
        .sort(
          (a, b) =>
            a.garmentSlug.localeCompare(b.garmentSlug) ||
            a.gsm - b.gsm ||
            a.colorName.localeCompare(b.colorName) ||
            compareProductSizes(a.size, b.size)
        ),
    [blanks, search]
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#222] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-400">
            Stock Controller
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            INVENTORY MANAGEMENT ({activeTab === "skus" ? `${variants.length} SKUs` : `${blanks.length} Blanks`})
          </h1>
        </div>

        <div className="inline-flex border border-[#2a2a2a] bg-[#111111] p-1 rounded-[4px]">
          <button
            type="button"
            onClick={() => setActiveTab("skus")}
            className={`px-3 py-1.5 text-xs font-mono font-bold uppercase inline-flex items-center gap-1.5 ${
              activeTab === "skus" ? "bg-amber-400 text-black" : "text-neutral-400 hover:text-white"
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Product SKUs</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("blanks")}
            className={`px-3 py-1.5 text-xs font-mono font-bold uppercase inline-flex items-center gap-1.5 ${
              activeTab === "blanks" ? "bg-amber-400 text-black" : "text-neutral-400 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Custom Studio Blanks</span>
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder={
            activeTab === "skus"
              ? "SEARCH SKUS, SIZES (XXS-5XL), OR COLORS..."
              : "SEARCH GARMENT, GSM, SIZE (XXS-5XL), OR COLOR..."
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[#111111] border border-[#222] pl-10 pr-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-amber-400"
        />
      </div>

      {activeTab === "blanks" && (
        <form
          onSubmit={handleAddOrSetBlankSize}
          className="p-4 border border-[#262626] bg-[#101010] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Add / Set Stock for Size (XXS – 5XL)</span>
            </h2>
            {statusMessage && (
              <span className="text-xs font-mono text-emerald-400">{statusMessage}</span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Garment</label>
              <select
                value={blankGarment}
                onChange={(e) => {
                  const slug = e.target.value;
                  setBlankGarment(slug);
                  const cfg = GARMENT_LIST.find((g) => g.slug === slug);
                  if (cfg) setBlankGsm(cfg.defaultWeightGsm);
                }}
                className="w-full bg-[#181818] border border-[#2c2c2c] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                {GARMENT_LIST.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Weight (GSM)</label>
              <select
                value={blankGsm}
                onChange={(e) => setBlankGsm(Number(e.target.value))}
                className="w-full bg-[#181818] border border-[#2c2c2c] px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              >
                {selectedGarmentCfg.fabricWeights.map((fw) => (
                  <option key={fw.gsm} value={fw.gsm}>
                    {fw.gsm} GSM
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Color</label>
              <select
                value={blankColor}
                onChange={(e) => setBlankColor(e.target.value)}
                className="w-full bg-[#181818] border border-[#2c2c2c] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                {PRESET_COLORS.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Size</label>
              <select
                value={blankSize}
                onChange={(e) => setBlankSize(e.target.value)}
                className="w-full bg-[#181818] border border-[#2c2c2c] px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              >
                {PRODUCT_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">On-Hand Stock</label>
              <input
                type="number"
                min={0}
                value={blankOnHand}
                onChange={(e) => setBlankOnHand(e.target.value)}
                className="w-full bg-[#181818] border border-[#2c2c2c] px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="submit"
              disabled={savingBlank}
              className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black font-black text-xs font-mono uppercase tracking-wider disabled:opacity-50"
            >
              {savingBlank ? "SAVING..." : "SET STOCK"}
            </button>
          </div>
        </form>
      )}

      {/* Inventory Table */}
      <div className="border border-[#222] bg-[#0E0E0E] overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-neutral-400">
            LOADING INVENTORY...
          </div>
        ) : activeTab === "skus" ? (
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
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
              <tr>
                <th className="p-3">GARMENT</th>
                <th className="p-3">GSM</th>
                <th className="p-3">COLOR</th>
                <th className="p-3">SIZE</th>
                <th className="p-3">ON HAND</th>
                <th className="p-3">AVAILABLE</th>
                <th className="p-3 text-right">QUICK ADJUST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1c1c]">
              {filteredBlanks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-neutral-500 font-mono">
                    No blank stock entries match your search.
                  </td>
                </tr>
              ) : (
                filteredBlanks.map((b) => (
                  <tr key={b.id} className="hover:bg-[#141414] transition-colors">
                    <td className="p-3 font-bold text-white">{b.garmentName}</td>
                    <td className="p-3 text-neutral-300">{b.gsm} GSM</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-neutral-700"
                          style={{ backgroundColor: b.colorHex }}
                        />
                        <span>{b.colorName}</span>
                      </div>
                    </td>
                    <td className="p-3 font-bold text-white">{b.size}</td>
                    <td className="p-3 text-neutral-300">{b.onHand}</td>
                    <td className="p-3 font-bold text-white">{b.available}</td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1 border border-[#2a2a2a] bg-[#141414]">
                        <button
                          type="button"
                          onClick={() => handleBlankStockUpdate(b.id, b.onHand - 5)}
                          disabled={updatingId === b.id}
                          className="p-1.5 hover:bg-[#222] text-neutral-400 hover:text-white"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBlankStockUpdate(b.id, b.onHand + 10)}
                          disabled={updatingId === b.id}
                          className="p-1.5 hover:bg-[#222] text-neutral-400 hover:text-white border-l border-[#2a2a2a]"
                        >
                          +10
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
