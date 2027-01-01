"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Search, Plus, Layers, Package } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { PRODUCT_SIZES, compareProductSizes } from "@/config/sizes";
import { GARMENT_LIST } from "@/config/garments";
import { PRESET_COLORS } from "@/lib/customizer/colors";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminBadge,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";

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
      <AdminPageHeader
        title={`Inventory (${activeTab === "skus" ? `${variants.length} SKUs` : `${blanks.length} blanks`})`}
        subtitle="Manage ready-to-ship SKU stock and Custom Studio blank inventory."
        actions={
          <div className="inline-flex rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("skus")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                activeTab === "skus"
                  ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] font-semibold"
                  : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Product SKUs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("blanks")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                activeTab === "blanks"
                  ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] font-semibold"
                  : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Custom studio blanks</span>
            </button>
          </div>
        }
      />

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder={
            activeTab === "skus"
              ? "Search SKUs, sizes (XXS–5XL), or colors"
              : "Search garment, GSM, size (XXS–5XL), or color"
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${adminInputClass} pl-9`}
        />
      </div>

      {activeTab === "blanks" && (
        <AdminCard
          title="Add or set blank size stock (XXS – 5XL)"
          actions={
            statusMessage ? (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {statusMessage}
              </span>
            ) : undefined
          }
        >
          <form onSubmit={handleAddOrSetBlankSize} className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <AdminField label="Garment">
              <select
                value={blankGarment}
                onChange={(e) => {
                  const slug = e.target.value;
                  setBlankGarment(slug);
                  const cfg = GARMENT_LIST.find((g) => g.slug === slug);
                  if (cfg) setBlankGsm(cfg.defaultWeightGsm);
                }}
                className={adminSelectClass}
              >
                {GARMENT_LIST.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.name}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Weight (GSM)">
              <select
                value={blankGsm}
                onChange={(e) => setBlankGsm(Number(e.target.value))}
                className={adminSelectClass}
              >
                {selectedGarmentCfg.fabricWeights.map((fw) => (
                  <option key={fw.gsm} value={fw.gsm}>
                    {fw.gsm} GSM
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Color">
              <select
                value={blankColor}
                onChange={(e) => setBlankColor(e.target.value)}
                className={adminSelectClass}
              >
                {PRESET_COLORS.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Size">
              <select
                value={blankSize}
                onChange={(e) => setBlankSize(e.target.value)}
                className={adminSelectClass}
              >
                {PRODUCT_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="On-hand stock">
              <input
                type="number"
                min={0}
                value={blankOnHand}
                onChange={(e) => setBlankOnHand(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
            <AdminButton type="submit" isLoading={savingBlank} className="w-full h-10">
              <Plus className="w-3.5 h-3.5" />
              <span>Set stock</span>
            </AdminButton>
          </form>
        </AdminCard>
      )}

      {/* Inventory Table */}
      <AdminCard noPadding>
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--admin-text-muted)]">
            Loading inventory...
          </div>
        ) : activeTab === "skus" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[var(--admin-surface-2)]">
                <tr>
                  <th className={adminThClass}>SKU code</th>
                  <th className={adminThClass}>Product</th>
                  <th className={adminThClass}>Color</th>
                  <th className={adminThClass}>Size</th>
                  <th className={adminThClass}>Price</th>
                  <th className={adminThClass}>Available stock</th>
                  <th className={adminThClass}>Status</th>
                  <th className={`${adminThClass} text-right`}>Quick adjust</th>
                </tr>
              </thead>
              <tbody>
                {filteredVariants.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-sm text-[var(--admin-text-muted)]">
                      No inventory variants match your search.
                    </td>
                  </tr>
                ) : (
                  filteredVariants.map((v) => {
                    const isLowStock = v.stock <= 15 && v.stock > 0;
                    const isOut = v.stock <= 0;

                    return (
                      <tr key={v.id} className="hover:bg-[var(--admin-surface-2)]/60 transition-colors">
                        <td className={`${adminTdClass} font-medium`}>{v.sku}</td>
                        <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>{v.product?.name}</td>
                        <td className={adminTdClass}>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full border border-[var(--admin-border-strong)]"
                              style={{ backgroundColor: v.colorHex }}
                            />
                            <span>{v.colorName}</span>
                          </div>
                        </td>
                        <td className={`${adminTdClass} font-medium`}>{v.size}</td>
                        <td className={`${adminTdClass} tabular-nums`}>{formatCurrency(v.price)}</td>
                        <td className={`${adminTdClass} font-semibold tabular-nums`}>
                          <span
                            className={
                              isOut
                                ? "text-red-600 dark:text-red-400"
                                : isLowStock
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-[var(--admin-text)]"
                            }
                          >
                            {v.stock}
                          </span>
                        </td>
                        <td className={adminTdClass}>
                          <AdminBadge tone={isOut ? "danger" : isLowStock ? "warning" : "success"}>
                            {isOut ? "Out of stock" : isLowStock ? "Low stock" : "In stock"}
                          </AdminBadge>
                        </td>
                        <td className={`${adminTdClass} text-right`}>
                          <div className="inline-flex items-center rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleStockUpdate(v.id, v.stock - 5)}
                              disabled={updatingId === v.id}
                              className="px-2.5 py-1 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
                              title="-5 units"
                            >
                              -5
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStockUpdate(v.id, v.stock + 10)}
                              disabled={updatingId === v.id}
                              className="px-2.5 py-1 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)] border-l border-[var(--admin-border)]"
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
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[var(--admin-surface-2)]">
                <tr>
                  <th className={adminThClass}>Garment</th>
                  <th className={adminThClass}>GSM</th>
                  <th className={adminThClass}>Color</th>
                  <th className={adminThClass}>Size</th>
                  <th className={adminThClass}>On hand</th>
                  <th className={adminThClass}>Available</th>
                  <th className={`${adminThClass} text-right`}>Quick adjust</th>
                </tr>
              </thead>
              <tbody>
                {filteredBlanks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-sm text-[var(--admin-text-muted)]">
                      No blank stock entries match your search.
                    </td>
                  </tr>
                ) : (
                  filteredBlanks.map((b) => (
                    <tr key={b.id} className="hover:bg-[var(--admin-surface-2)]/60 transition-colors">
                      <td className={`${adminTdClass} font-medium`}>{b.garmentName}</td>
                      <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>{b.gsm} GSM</td>
                      <td className={adminTdClass}>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-[var(--admin-border-strong)]"
                            style={{ backgroundColor: b.colorHex }}
                          />
                          <span>{b.colorName}</span>
                        </div>
                      </td>
                      <td className={`${adminTdClass} font-medium`}>{b.size}</td>
                      <td className={`${adminTdClass} tabular-nums`}>{b.onHand}</td>
                      <td className={`${adminTdClass} font-semibold tabular-nums`}>{b.available}</td>
                      <td className={`${adminTdClass} text-right`}>
                        <div className="inline-flex items-center rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleBlankStockUpdate(b.id, b.onHand - 5)}
                            disabled={updatingId === b.id}
                            className="px-2.5 py-1 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBlankStockUpdate(b.id, b.onHand + 10)}
                            disabled={updatingId === b.id}
                            className="px-2.5 py-1 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)] border-l border-[var(--admin-border)]"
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
          </div>
        )}
      </AdminCard>
    </div>
  );
}
