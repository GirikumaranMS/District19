"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShieldCheck,
  Tag,
  ArrowLeft,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

import { EmptyCart } from "@/components/cart/EmptyCart";

export default function FullCartPage() {
  const router = useRouter();
  const { user, policy } = useAuth();
  const isStrictLoggedOut = !user && policy.AUTH_POLICY === "strict";
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    subtotal,
    discount,
    shippingFee,
    total,
    freeShippingThreshold,
    amountNeededForFreeShipping,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponCode, setCouponCode] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMessage, setCouponMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const progressPercent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponMessage(null);
    const res = await applyCoupon(couponCode);
    setCouponLoading(false);
    if (res.success) {
      setCouponMessage({ type: "success", text: res.message });
      setCouponCode("");
    } else {
      setCouponMessage({ type: "error", text: res.message });
    }
  };

  if (items.length === 0 || isStrictLoggedOut) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyCart />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-[#222222] pb-6 flex items-center justify-between">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Review Bag
          </span>
          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
            YOUR SHOPPING CART ({items.reduce((s, i) => s + i.quantity, 0)})
          </h1>
        </div>
        <button
          onClick={clearCart}
          className="text-xs font-mono uppercase text-neutral-500 hover:text-red-400 transition-colors"
        >
          Clear Cart
        </button>
      </div>

      {/* Free Shipping Alert Bar */}
      <div className="p-4 rounded-2xl bg-[#141414] border border-[#222222] space-y-2">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
          {amountNeededForFreeShipping > 0 ? (
            <span>
              Add <strong className="text-white">{formatCurrency(amountNeededForFreeShipping)}</strong> more for <strong className="text-amber-400">FREE SHIPPING</strong>
            </span>
          ) : (
            <span className="text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Free shipping unlocked!
            </span>
          )}
          <span className="font-mono text-neutral-400">{progressPercent}%</span>
        </div>
        <div className="w-full h-1.5 bg-[#262626] overflow-hidden rounded-full">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              amountNeededForFreeShipping === 0 ? "bg-emerald-500" : "bg-white"
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Grid: Cart Items (8 cols) & Order Summary (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Cart Items List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="divide-y divide-[#222222] rounded-2xl border border-[#222222] bg-[#0E0E0E] overflow-hidden">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between"
              >
                {/* Image + Title */}
                <div className="flex gap-4 items-center flex-1">
                  <div className="relative w-20 sm:w-24 aspect-[4/5] rounded-xl bg-[#181818] overflow-hidden flex-shrink-0 border border-[#222]">
                    <Image
                      src={item.imageUrl || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&q=80"}
                      alt={item.name}
                      fill
                      className="object-cover"
                      sizes="100px"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Link
                      href={item.isCustom ? "/customize" : `/product/${item.slug}`}
                      className="text-sm font-bold uppercase text-white hover:text-neutral-300 transition-colors line-clamp-1"
                    >
                      {item.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-neutral-400">
                      <span className="bg-[#1c1c1c] px-2 py-0.5 border border-[#2a2a2a] text-neutral-200">
                        SIZE: {item.size}
                      </span>
                      {(item.gsm || item.customDesign?.gsm) && (
                        <span className="bg-[#1c1c1c] px-2 py-0.5 border border-[#2a2a2a] text-neutral-200">
                          {item.gsm || item.customDesign?.gsm} GSM
                          {item.priceSnapshot?.weightLabel ? ` · ${item.priceSnapshot.weightLabel}` : ""}
                        </span>
                      )}
                      <span>•</span>
                      <span className="inline-flex items-center gap-1.5">
                        {(item.customDesign?.colorHex || item.priceSnapshot?.colorHex) && (
                          <span
                            className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: item.customDesign?.colorHex || item.priceSnapshot?.colorHex }}
                          />
                        )}
                        <span>COLOR: {item.color}</span>
                      </span>
                    </div>
                    {item.isCustom && item.priceSnapshot?.placements && (
                      <div className="text-[11px] font-mono text-neutral-400">
                        Base ₹{item.priceSnapshot.basePrice}
                        {(() => {
                          const wd = Number(
                            item.priceSnapshot.weightDelta ?? item.priceSnapshot.weightSurcharge ?? 0
                          );
                          if (wd === 0) return "";
                          return wd < 0 ? ` - ₹${Math.abs(wd)} Weight` : ` + ₹${wd} Weight`;
                        })()}
                        {Number(item.priceSnapshot.customColorSurcharge) > 0
                          ? ` + Colour +₹${item.priceSnapshot.customColorSurcharge}`
                          : ""}
                        {item.priceSnapshot.placements
                          .map((pl) => ` · ${pl.label}: ${pl.price > 0 ? `+₹${pl.price}` : "Included"}`)
                          .join("")}
                      </div>
                    )}
                    <div className="text-xs font-mono text-neutral-400">
                      Unit Price: <span className="text-white">{formatCurrency(item.price)}</span>
                    </div>
                  </div>
                </div>

                {/* Quantity & Total Price */}
                <div className="flex items-center justify-between w-full sm:w-auto gap-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#222]">
                  {/* Quantity */}
                  <div className="flex items-center rounded-full border border-[#2a2a2a] bg-[#141414] px-1">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="p-2 text-neutral-400 hover:text-white transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-mono font-bold text-white">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="p-2 text-neutral-400 hover:text-white transition-colors"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Line Total */}
                  <div className="text-right font-mono">
                    <span className="text-sm font-bold text-white block">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>

                  {/* Remove */}
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-neutral-500 hover:text-red-400 transition-colors p-1"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase text-neutral-400 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Continue Shopping</span>
            </Link>
          </div>
        </div>

        {/* Right Column: Order Summary (4 cols) */}
        <div className="lg:col-span-4 p-6 rounded-2xl bg-[#0E0E0E] border border-[#222222] space-y-6 sticky top-24">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-3">
            Order Summary
          </h3>

          {/* Promo Code Input */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase text-neutral-300">
              Promotional Code
            </span>
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. WELCOME10"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="flex-1 rounded-full bg-[#141414] border border-[#2a2a2a] px-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  isLoading={couponLoading}
                  className="px-4 text-xs"
                >
                  APPLY
                </Button>
              </form>
            ) : (
              <div className="flex items-center justify-between p-3 rounded-full bg-[#141414] border border-emerald-800/40 text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-mono font-bold">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{appliedCoupon.code} (-{formatCurrency(discount)})</span>
                </div>
                <button
                  onClick={removeCoupon}
                  className="text-[11px] text-neutral-400 hover:text-red-400 uppercase font-bold"
                >
                  Remove
                </button>
              </div>
            )}
            {couponMessage && (
              <p className={`text-xs ${couponMessage.type === "success" ? "text-emerald-400" : "text-red-400"}`}>
                {couponMessage.text}
              </p>
            )}
          </div>

          {/* Breakdown Lines */}
          <div className="space-y-2.5 text-xs text-neutral-300 pt-2 border-t border-[#222]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-mono text-white">{formatCurrency(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Promotional Discount</span>
                <span className="font-mono">-{formatCurrency(discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Estimated Shipping</span>
              <span className="font-mono text-white">
                {shippingFee === 0 ? (
                  <strong className="text-emerald-400 uppercase">FREE</strong>
                ) : (
                  formatCurrency(shippingFee)
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Estimated Tax</span>
              <span className="font-mono text-neutral-400">Included</span>
            </div>

            <div className="flex justify-between text-base font-bold text-white pt-4 border-t border-[#222]">
              <span className="uppercase tracking-wider">Total</span>
              <span className="font-mono text-lg">{formatCurrency(total)}</span>
            </div>
          </div>

          {/* Checkout Action */}
          <div className="space-y-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() => router.push("/checkout")}
              className="w-full flex items-center justify-center gap-2 text-xs tracking-widest"
            >
              <span>PROCEED TO CHECKOUT</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
            <p className="text-[11px] text-center text-neutral-500 font-mono">
              Safe & Encrypted 256-bit Checkout Guarantee
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
