"use client";

import React, { useState } from "react";
import { Plus, Tag, Check, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([
    {
      id: "cpn_1",
      code: "WELCOME10",
      description: "10% off for first order",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderAmount: 499,
      usageLimit: 5000,
      usageCount: 142,
      isActive: true,
    },
    {
      id: "cpn_2",
      code: "DISTRICT20",
      description: "Flat ₹200 off above ₹1,499",
      discountType: "FIXED",
      discountValue: 200,
      minOrderAmount: 1499,
      usageLimit: 1000,
      usageCount: 84,
      isActive: true,
    },
    {
      id: "cpn_3",
      code: "FREESHIP",
      description: "Free express shipping coupon",
      discountType: "FIXED",
      discountValue: 100,
      minOrderAmount: 0,
      usageLimit: 2000,
      usageCount: 310,
      isActive: true,
    },
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    description: "",
    discountType: "PERCENTAGE",
    discountValue: "",
    minOrderAmount: "",
  });

  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoupon.code || !newCoupon.discountValue) return;

    setCoupons([
      ...coupons,
      {
        id: `cpn_${Date.now()}`,
        code: newCoupon.code.toUpperCase().trim(),
        description: newCoupon.description,
        discountType: newCoupon.discountType as any,
        discountValue: parseFloat(newCoupon.discountValue),
        minOrderAmount: newCoupon.minOrderAmount ? parseFloat(newCoupon.minOrderAmount) : 0,
        usageLimit: 1000,
        usageCount: 0,
        isActive: true,
      },
    ]);

    setIsModalOpen(false);
    setNewCoupon({ code: "", description: "", discountType: "PERCENTAGE", discountValue: "", minOrderAmount: "" });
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {coupons.map((c) => (
          <div key={c.id} className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 bg-[#1c1c1c] border border-amber-500/40 text-amber-400 font-mono font-black text-sm uppercase">
                {c.code}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-800 uppercase font-bold">
                ACTIVE
              </span>
            </div>

            <p className="text-xs text-neutral-300 font-sans">{c.description}</p>

            <div className="space-y-1 text-xs font-mono text-neutral-400 pt-2 border-t border-[#222]">
              <div className="flex justify-between">
                <span>Discount:</span>
                <strong className="text-white">
                  {c.discountType === "PERCENTAGE" ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Min Order:</span>
                <span className="text-white">₹{c.minOrderAmount}</span>
              </div>
              <div className="flex justify-between">
                <span>Used Count:</span>
                <span className="text-white">{c.usageCount} times</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Coupon Modal */}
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
            </select>
          </div>

          <Input
            label="Discount Value"
            type="number"
            placeholder="25"
            value={newCoupon.discountValue}
            onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: e.target.value })}
            required
          />

          <Input
            label="Minimum Order Value (INR)"
            type="number"
            placeholder="999"
            value={newCoupon.minOrderAmount}
            onChange={(e) => setNewCoupon({ ...newCoupon, minOrderAmount: e.target.value })}
          />

          <Input
            label="Description"
            placeholder="e.g. Flash weekend 25% discount"
            value={newCoupon.description}
            onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
          />

          <Button type="submit" variant="primary" size="lg" className="w-full mt-4 text-xs tracking-widest">
            CREATE & ACTIVATE COUPON
          </Button>
        </form>
      </Modal>
    </div>
  );
}
