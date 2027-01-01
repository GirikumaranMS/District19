"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminBadge,
} from "@/components/admin/AdminUI";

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
      <AdminPageHeader
        title={`Coupons (${coupons.length})`}
        subtitle="Create and manage discount codes and free-shipping promos."
        actions={
          <AdminButton type="button" variant="primary" onClick={() => setIsModalOpen(true)}>
            <Plus className="w-4 h-4" /> Create coupon
          </AdminButton>
        }
      />

      {error && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <AdminCard>
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[var(--admin-text-muted)]">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading coupons...
          </div>
        </AdminCard>
      ) : coupons.length === 0 ? (
        <AdminCard>
          <div className="py-12 text-center text-sm text-[var(--admin-text-muted)]">
            No promotional coupons created yet.
          </div>
        </AdminCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {coupons.map((c) => (
            <AdminCard key={c.id}>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] font-mono font-bold text-sm">
                    {c.code}
                  </span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleToggleActive(c)}>
                      <AdminBadge tone={c.isActive ? "success" : "neutral"}>
                        {c.isActive ? "Active" : "Paused"}
                      </AdminBadge>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCoupon(c.id)}
                      className="p-1 text-[var(--admin-text-subtle)] hover:text-red-500"
                      aria-label={`Delete coupon ${c.code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[var(--admin-text-muted)]">
                  {c.description || "Store promotional code"}
                </p>

                <div className="space-y-1.5 text-xs text-[var(--admin-text-muted)] pt-3 border-t border-[var(--admin-border)]">
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <strong className="text-[var(--admin-text)]">
                      {c.discountType === "FREE_SHIPPING"
                        ? "Free shipping"
                        : c.discountType === "PERCENTAGE"
                          ? `${c.discountValue}% off`
                          : `₹${c.discountValue} off`}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Minimum order</span>
                    <span className="text-[var(--admin-text)] tabular-nums">₹{c.minOrderAmount || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Used count</span>
                    <span className="text-[var(--admin-text)] tabular-nums">
                      {c.usageCount}
                      {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </AdminCard>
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
