"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, ShieldCheck, Tag } from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export function CartDrawer() {
  const router = useRouter();
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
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

  if (!isOpen) return null;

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

  const handleCheckout = () => {
    closeCart();
    router.push("/checkout");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={closeCart}
      />

      {/* Cart Panel */}
      <div className="relative w-full max-w-md bg-[#0D0D0D] border-l border-[#262626] h-full flex flex-col justify-between z-10 shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="p-5 border-b border-[#222222] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-white" />
            <h3 className="text-sm font-black uppercase tracking-wider text-white">
              YOUR CART ({items.reduce((s, i) => s + i.quantity, 0)})
            </h3>
          </div>
          <button
            onClick={closeCart}
            className="p-1.5 text-neutral-400 hover:text-white transition-colors"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress Meter */}
        <div className="px-5 py-3.5 bg-[#141414] border-b border-[#222222]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider mb-2">
            {amountNeededForFreeShipping > 0 ? (
              <span className="text-neutral-300">
                Add <strong className="text-white">{formatCurrency(amountNeededForFreeShipping)}</strong> for <strong className="text-amber-400">FREE EXPRESS SHIPPING</strong>
              </span>
            ) : (
              <span className="text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                You&apos;ve unlocked FREE EXPRESS SHIPPING!
              </span>
            )}
            <span className="text-neutral-400 font-mono">{progressPercent}%</span>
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

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-12">
              <div className="w-16 h-16 rounded-full bg-[#181818] border border-[#2a2a2a] flex items-center justify-center text-neutral-500">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black uppercase tracking-tight text-white">
                  YOUR CART IS EMPTY
                </h4>
                <p className="text-xs text-neutral-500 max-w-xs">
                  Looks like you haven&apos;t added any district pieces yet.
                </p>
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  closeCart();
                  router.push("/shop");
                }}
                className="mt-4"
              >
                START SHOPPING
              </Button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 p-3 bg-[#141414] border border-[#222222] hover:border-[#333333] transition-colors"
              >
                {/* Thumbnail */}
                <div className="relative w-20 aspect-[4/5] bg-[#1a1a1a] flex-shrink-0 overflow-hidden">
                  <Image
                    src={item.imageUrl || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&q=80"}
                    alt={item.name}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </div>

                {/* Details */}
                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={closeCart}
                        className="text-xs font-bold uppercase text-white hover:text-neutral-300 line-clamp-1"
                      >
                        {item.name}
                      </Link>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="text-neutral-500 hover:text-red-400 transition-colors p-0.5"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono text-neutral-400">
                      <span className="bg-[#222222] px-1.5 py-0.5 text-neutral-300">
                        {item.size}
                      </span>
                      <span>•</span>
                      <span>{item.color}</span>
                      {item.isCustom && (
                        <span className="px-1.5 py-0.2 bg-amber-950 text-amber-300 border border-amber-800 text-[9px] font-bold">
                          CUSTOM
                        </span>
                      )}
                    </div>

                    {item.customDesign && (
                      <div className="mt-1 text-[10px] font-mono text-neutral-500 line-clamp-1">
                        {item.customDesign.technique} • {item.customDesign.placement}
                        {item.customDesign.customText && ` • "${item.customDesign.customText}"`}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {/* Quantity controls */}
                    <div className="flex items-center border border-[#2a2a2a] bg-[#0d0d0d]">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-3 text-xs font-mono font-bold text-white">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Price */}
                    <div className="text-right">
                      <span className="text-xs font-mono font-bold text-white">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer & Checkout Action */}
        {items.length > 0 && (
          <div className="p-5 border-t border-[#222222] bg-[#111111] space-y-4">
            {/* Quick Coupon Row */}
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  placeholder="PROMO CODE (e.g. WELCOME10)"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="flex-1 bg-[#181818] border border-[#2a2a2a] px-3 py-2 text-xs uppercase font-mono tracking-wider text-white placeholder-neutral-500 focus:outline-none focus:border-white"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  isLoading={couponLoading}
                  className="px-4 text-[11px]"
                >
                  APPLY
                </Button>
              </form>
            ) : (
              <div className="flex items-center justify-between p-2.5 bg-[#181818] border border-emerald-800/40 text-xs">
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
              <p
                className={`text-[11px] font-medium ${
                  couponMessage.type === "success" ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {couponMessage.text}
              </p>
            )}

            {/* Calculations Breakdown */}
            <div className="space-y-1.5 text-xs text-neutral-400 pt-2 border-t border-[#222222]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-white">{formatCurrency(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount</span>
                  <span className="font-mono">-{formatCurrency(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-mono text-white">
                  {shippingFee === 0 ? (
                    <strong className="text-emerald-400 uppercase">FREE</strong>
                  ) : (
                    formatCurrency(shippingFee)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-[#222222]">
                <span className="uppercase tracking-wider">Estimated Total</span>
                <span className="font-mono text-base">{formatCurrency(total)}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-2">
              <Button
                variant="primary"
                size="md"
                className="w-full flex items-center justify-center gap-2"
                onClick={handleCheckout}
              >
                <span>CHECKOUT NOW</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
              <div className="text-center">
                <Link
                  href="/cart"
                  onClick={closeCart}
                  className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white transition-colors"
                >
                  View Full Cart & Details
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
