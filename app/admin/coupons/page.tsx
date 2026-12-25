"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  minOrderAmount: number | null;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    description: "",
    discountType: "PERCENTAGE",
    discountValue: "",
    minOrderAmount: "",
    usageLimit: "1000",
  });

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons");
      const data = await res.json();
      if (res.ok && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      } else {
        setError(data.message || "Could not load coupons.");
      }
    } catch {
      setError("Network error fetching coupons.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCoupons();
  }, []);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoupon.code) return;
    if (newCoupon.discountType !== "FREE_SHIPPING" && !newCoupon.discountValue) return;

    setIsSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          code: newCoupon.code.toUpperCase().trim(),
          description: newCoupon.description.trim() || null,
          discountType: newCoupon.discountType,
          discountValue:
            newCoupon.discountType === "FREE_SHIPPING" ? 0 : parseFloat(newCoupon.discountValue),
          minOrderAmount: newCoupon.minOrderAmount ? parseFloat(newCoupon.minOrderAmount) : 0,
          usageLimit: newCoupon.usageLimit ? parseInt(newCoupon.usageLimit, 10) : 1000,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to create coupon.");
        return;
      }
      setIsModalOpen(false);
      setNewCoupon({
        code: "",
        description: "",
        discountType: "PERCENTAGE",
        discountValue: "",
        minOrderAmount: "",
        usageLimit: "1000",
      });
      await loadCoupons();
    } catch {
      setError("Network error creating coupon.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (coupon: CouponRow) => {
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      if (res.ok) {
        await loadCoupons();
      }
    } catch {}
  };

  const handleDeleteCoupon = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/coupons/${id}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin" },
      });
      if (res.ok) {
        await loadCoupons();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Delete requires Super Admin privileges.");
      }
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Promotional Engine
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            COUPONS & DISCOUNTS ({coupons.length})
          </h1>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>CREATE COUPON</span>
        </Button>
      </div>

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-xs font-mono text-neutral-400">
          <RefreshCw className="w-4 h-4 animate-spin" /> LOADING COUPONS...
        </div>
      ) : coupons.length === 0 ? (
        <div className="p-10 bg-[#0E0E0E] border border-[#222] text-center text-xs font-mono text-neutral-400">
          No promotional coupons created yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {coupons.map((c) => (
            <div key={c.id} className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="px-3 py-1 bg-[#1c1c1c] border border-amber-500/40 text-amber-400 font-mono font-black text-sm uppercase">
                  {c.code}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(c)}
                    className={`text-[10px] font-mono px-2 py-0.5 border uppercase font-bold ${
                      c.isActive
                        ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                        : "bg-neutral-900 text-neutral-400 border-neutral-700"
                    }`}
                  >
                    {c.isActive ? "ACTIVE" : "PAUSED"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(c.id)}
                    className="p-1 text-neutral-500 hover:text-red-400"
                    aria-label={`Delete coupon ${c.code}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-neutral-300 font-sans">
                {c.description || "Store promotional code"}
              </p>

              <div className="space-y-1 text-xs font-mono text-neutral-400 pt-2 border-t border-[#222]">
                <div className="flex justify-between">
                  <span>Discount:</span>
                  <strong className="text-white">
                    {c.discountType === "FREE_SHIPPING"
                      ? "FREE SHIPPING"
                      : c.discountType === "PERCENTAGE"
                        ? `${c.discountValue}% OFF`
                        : `₹${c.discountValue} OFF`}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Min Order:</span>
                  <span className="text-white">₹{c.minOrderAmount || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span>Used Count:</span>
                  <span className="text-white">
                    {c.usageCount}
                    {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="CREATE PROMOTIONAL COUPON">
        <form onSubmit={handleCreateCoupon} className="space-y-4">
          <Input
            label="Promo Code"
            placeholder="e.g. FLASH25"
            value={newCoupon.code}
            onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Discount Type
            </label>
            <select
              value={newCoupon.discountType}
              onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })}
              className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs font-mono text-white focus:outline-none focus:border-white"
            >
              <option value="PERCENTAGE">PERCENTAGE (%)</option>
              <option value="FIXED">FIXED AMOUNT (INR)</option>
              <option value="FREE_SHIPPING">FREE SHIPPING</option>
            </select>
          </div>

          {newCoupon.discountType !== "FREE_SHIPPING" && (
            <Input
              label="Discount Value"
              type="number"
              placeholder="25"
              value={newCoupon.discountValue}
              onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: e.target.value })}
              required
            />
          )}

          <Input
            label="Minimum Order Value (INR)"
            type="number"
            placeholder="999"
            value={newCoupon.minOrderAmount}
            onChange={(e) => setNewCoupon({ ...newCoupon, minOrderAmount: e.target.value })}
          />

          <Input
            label="Total Redemption Limit"
            type="number"
            placeholder="1000"
            value={newCoupon.usageLimit}
            onChange={(e) => setNewCoupon({ ...newCoupon, usageLimit: e.target.value })}
          />

          <Input
            label="Description"
            placeholder="e.g. Flash weekend 25% discount"
            value={newCoupon.description}
            onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSaving}
            className="w-full mt-4 text-xs tracking-widest"
          >
            CREATE & ACTIVATE COUPON
          </Button>
        </form>
      </Modal>
    </div>
  );
}
