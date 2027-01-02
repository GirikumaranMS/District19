"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Tag,
  RefreshCw,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { EmptyCart } from "@/components/cart/EmptyCart";

export function CartDrawer() {
  const router = useRouter();
  const { user, policy, openAuthModal } = useAuth();
  const {
    items,
    isOpen,
    mergeFailed,
    retryMerge,
    closeCart,
    updateQuantity,
    removeItem,
    subtotal,
    discount,
    shippingFee,
    total,
    totalQuantity,
    freeShippingThreshold,
    amountNeededForFreeShipping,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponCode, setCouponCode] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMessage, setCouponMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeCart();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  const progressPercent =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
      : 100;

  const isStrictLoggedOut = !user && policy.AUTH_POLICY === "strict";
  const needsLoginToCheckout = !user && !policy.GUEST_CHECKOUT;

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
    if (needsLoginToCheckout) {
      openAuthModal("checkout", { returnUrl: "/checkout" });
      return;
    }
    router.push("/checkout");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity motion-safe:animate-fade-in"
        onClick={closeCart}
        aria-hidden="true"
      />

      {/* Panel: 420px on desktop, 100% on mobile, with safe-area padding & zero clipping */}
      <div className="relative w-full sm:w-[420px] max-w-full bg-[#0D0D0D] border-l border-[#262626] h-full flex flex-col z-10 shadow-2xl overflow-x-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] motion-safe:animate-fade-in">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex-shrink-0 px-5 py-4 bg-[#0D0D0D] border-b border-[#222222] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-5 h-5 text-white flex-shrink-0" strokeWidth={1.75} />
            <h3 className="text-sm font-black uppercase tracking-wider text-white truncate">
              Your Bag ({totalQuantity})
            </h3>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="w-11 h-11 -mr-2 inline-flex items-center justify-center rounded-full text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 flex-shrink-0"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Free Shipping Meter: single text line + progress bar + % inside bar row */}
        {!isStrictLoggedOut && (
          <div className="flex-shrink-0 px-5 py-3 bg-[#141414] border-b border-[#222222] space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider truncate">
              {amountNeededForFreeShipping > 0 ? (
                <span className="text-neutral-300">
                  Add <strong className="text-white">{formatCurrency(amountNeededForFreeShipping)}</strong> more for{" "}
                  <strong className="text-amber-400">free shipping</strong>
                </span>
              ) : (
                <span className="text-emerald-400 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Free shipping unlocked</span>
                </span>
              )}
            </p>
            <div className="flex items-center gap-3 w-full">
              <div className="flex-1 min-w-0 h-1.5 bg-[#262626] overflow-hidden rounded-full">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    amountNeededForFreeShipping === 0 ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[11px] font-mono tabular-nums text-neutral-300 flex-shrink-0">
                {progressPercent}%
              </span>
            </div>
          </div>
        )}

        {/* Pending Merge Retry Banner */}
        {mergeFailed && (
          <div className="flex-shrink-0 px-5 py-2.5 bg-amber-950/60 border-b border-amber-700/60 flex items-center justify-between gap-2 text-[11px] font-mono text-amber-200">
            <span>Syncing local bag items failed.</span>
            <button
              type="button"
              onClick={() => void retryMerge()}
              className="inline-flex items-center gap-1 font-bold uppercase text-amber-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded px-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 || isStrictLoggedOut ? (
            <EmptyCart onCloseDrawer={closeCart} />
          ) : (
            items.map((item) => {
              const thumbUrl =
                item.customDesign?.previewUrl ||
                item.imageUrl ||
                "/images/logo.png";

              return (
                <div
                  key={item.id}
                  className="flex gap-3.5 p-3 bg-[#141414] border border-[#222222] hover:border-[#333333] transition-colors rounded-2xl"
                >
                  <div className="relative w-20 aspect-[4/5] bg-[#1a1a1a] flex-shrink-0 overflow-hidden rounded-xl">
                    <Image
                      src={thumbUrl}
                      alt={item.name}
                      fill
                      unoptimized={thumbUrl.startsWith("data:")}
                      className="object-cover"
                      sizes="80px"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <Link
                          href={item.isCustom ? "/customize" : `/product/${item.slug}`}
                          onClick={closeCart}
                          className="text-xs font-bold uppercase text-white hover:text-amber-400 line-clamp-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void removeItem(item.id)}
                          className="w-8 h-8 -mr-1 -mt-1 inline-flex items-center justify-center text-neutral-400 hover:text-red-400 transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 flex-shrink-0"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-neutral-400">
                        <span className="bg-[#222222] px-2 py-0.5 text-neutral-200 rounded-full">
                          {item.size}
                        </span>
                        {(item.gsm || item.customDesign?.gsm) && (
                          <span className="bg-[#222222] px-2 py-0.5 text-neutral-200 rounded-full">
                            {item.gsm || item.customDesign?.gsm} GSM
                            {item.priceSnapshot?.weightLabel ? ` · ${item.priceSnapshot.weightLabel}` : ""}
                          </span>
                        )}
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                          {(item.customDesign?.colorHex || item.priceSnapshot?.colorHex) && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                              style={{ backgroundColor: item.customDesign?.colorHex || item.priceSnapshot?.colorHex }}
                            />
                          )}
                          <span className="truncate">{item.color}</span>
                        </span>
                        {item.isCustom && (
                          <span className="px-2 py-0.5 bg-amber-950 text-amber-300 border border-amber-800 text-[9px] font-bold rounded-full">
                            CUSTOM
                          </span>
                        )}
                      </div>

                      {item.isCustom && item.priceSnapshot?.placements && (
                        <div className="mt-1 text-[10px] font-mono text-neutral-400 space-y-0.5">
                          <div>
                            Base ₹{item.priceSnapshot.basePrice}
                            {(() => {
                              const wd = Number(
                                item.priceSnapshot.weightDelta ?? item.priceSnapshot.weightSurcharge ?? 0
                              );
                              if (wd === 0) return "";
                              return wd < 0 ? ` · -₹${Math.abs(wd)} GSM` : ` · +₹${wd} GSM`;
                            })()}
                            {Number(item.priceSnapshot.customColorSurcharge) > 0
                              ? ` · +₹${item.priceSnapshot.customColorSurcharge} colour`
                              : ""}
                            {item.priceSnapshot.placements
                              .filter((pl) => pl.price > 0)
                              .map((pl) => ` · ${pl.label} +₹${pl.price}`)
                              .join("")}
                          </div>
                        </div>
                      )}

                      {item.isCustom && (
                        <div className="mt-1.5">
                          <Link
                            href="/account/designs"
                            onClick={closeCart}
                            className="text-[10px] font-mono uppercase tracking-wider text-amber-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                          >
                            Saved designs
                          </Link>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center border border-[#2a2a2a] bg-[#0d0d0d] rounded-full">
                        <button
                          type="button"
                          onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                          className="w-8 h-8 inline-flex items-center justify-center text-neutral-300 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-mono font-bold text-white tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                          className="w-8 h-8 inline-flex items-center justify-center text-neutral-300 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="text-right">
                        <span className="text-xs font-mono font-bold text-white tabular-nums">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Footer */}
        {!isStrictLoggedOut && items.length > 0 && (
          <div className="sticky bottom-0 z-10 flex-shrink-0 p-5 border-t border-[#222222] bg-[#111111] space-y-3.5">
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  aria-label="Coupon code"
                  placeholder="PROMO CODE (e.g. WELCOME10)"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="flex-1 min-w-0 min-h-[40px] rounded-full bg-[#181818] border border-[#2a2a2a] px-4 py-2 text-xs uppercase font-mono tracking-wider text-white placeholder-neutral-500 focus:outline-none focus:border-amber-400"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  isLoading={couponLoading}
                  className="px-4 text-[11px] flex-shrink-0"
                >
                  APPLY
                </Button>
              </form>
            ) : (
              <div className="flex items-center justify-between p-2.5 rounded-full bg-[#181818] border border-emerald-800/40 text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-mono font-bold truncate">
                  <Tag className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">
                    {appliedCoupon.code} (-{formatCurrency(discount)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="text-[11px] text-neutral-400 hover:text-red-400 uppercase font-bold ml-2"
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

            <div className="space-y-1.5 text-xs text-neutral-400 pt-2 border-t border-[#222222]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-white tabular-nums">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(discount)}</span>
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
                <span className="font-mono text-base tabular-nums">{formatCurrency(total)}</span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <Button
                type="button"
                variant="primary"
                size="md"
                className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-black font-black uppercase text-xs tracking-wider"
                onClick={handleCheckout}
              >
                <span>{needsLoginToCheckout ? "Login to checkout" : "Checkout"}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
              <div className="text-center">
                <Link
                  href="/cart"
                  onClick={closeCart}
                  className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white transition-colors"
                >
                  View Full Bag & Details
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
