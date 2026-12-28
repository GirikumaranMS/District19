import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ordersApi, type QuoteSummaryDto } from "@/services/api";
import { useCartStore } from "@/stores/cart-store";

export default function CartPage() {
  const { items, updateQuantity, removeItem } = useCartStore();
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteSummaryDto | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const navigate = useNavigate();

  const localSubtotal = items.reduce((s, i) => s + i.unitPriceInr * i.quantity, 0);

  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    setLoadingQuote(true);
    setQuoteError(null);

    ordersApi
      .quote({
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          itemType: i.itemType,
          designId: i.designId,
          designVersionId: i.designVersionId,
        })),
        couponCode: appliedCoupon,
      })
      .then((res) => {
        if (!cancelled) setQuote(res.data.quote);
      })
      .catch((err) => {
        if (!cancelled) {
          setQuoteError(err instanceof Error ? err.message : "Could not calculate server quote.");
          if (appliedCoupon) setAppliedCoupon(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingQuote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [items, appliedCoupon]);

  function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setAppliedCoupon(code);
    toast.info(`Checking coupon ${code}...`);
  }

  if (items.length === 0) {
    return (
      <div className="d19-container py-24 text-center space-y-4">
        <ShoppingBag className="w-10 h-10 text-amber-400 mx-auto" />
        <h1 className="text-3xl font-black uppercase text-white">Your Bag Is Empty</h1>
        <p className="text-sm text-[#A3A3A3]">
          Add a ready-made drop piece or customize a heavyweight tee in our Design Studio.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button asChild>
            <Link to="/shop">Browse Drop</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/design/oversized-custom-blank">Open Studio</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="d19-container py-10 space-y-8">
      <div className="border-b border-white/10 pb-4 flex items-end justify-between">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            SHOPPING BAG
          </span>
          <h1 className="text-3xl font-black uppercase text-white">
            {items.reduce((s, i) => s + i.quantity, 0)} Item(s)
          </h1>
        </div>
        <Link to="/shop" className="text-xs font-mono text-neutral-400 hover:text-white underline">
          Continue Shopping
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Items */}
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 flex gap-4 items-center"
            >
              <div className="relative w-24 h-28 rounded-lg bg-[#1A1A1A] border border-white/10 overflow-hidden shrink-0">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-contain p-1.5"
                />
                {item.designPreviewUrl && (
                  <img
                    src={item.designPreviewUrl}
                    alt="Custom artwork"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/product/${item.slug}`}
                      className="text-sm font-bold text-white hover:text-amber-400"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs font-mono text-neutral-400">
                      {item.colorName} · Size {item.size} ·{" "}
                      <span className={item.itemType === "CUSTOM" ? "text-amber-400" : ""}>
                        {item.itemType === "CUSTOM" ? "Custom Print" : "Ready-Made"}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => removeItem(item.id)}
                    className="p-1.5 text-neutral-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded border border-white/15 bg-[#0A0A0A]">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="p-1.5 text-neutral-300 hover:text-white"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-mono text-white">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="p-1.5 text-neutral-300 hover:text-white"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-sm font-mono font-bold text-white">
                    ₹{(item.unitPriceInr * item.quantity).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-4 rounded-xl border border-white/15 bg-[#111111] p-6 space-y-5">
          <h2 className="text-sm font-black uppercase tracking-wider text-white">Order Summary</h2>

          <form onSubmit={handleApplyCoupon} className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon code (e.g. DISTRICT10)"
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-xs font-mono uppercase text-white focus:border-amber-400 outline-none"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm">
              Apply
            </Button>
          </form>

          {quote?.couponMessage && (
            <p className="text-xs font-mono text-emerald-400">{quote.couponMessage}</p>
          )}
          {quoteError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded p-2.5">
              {quoteError}
            </p>
          )}

          <div className="space-y-2.5 text-xs border-t border-white/10 pt-4">
            <div className="flex justify-between text-neutral-300">
              <span>Subtotal</span>
              <span className="font-mono">
                ₹{(quote?.subtotalInr ?? localSubtotal).toLocaleString("en-IN")}
              </span>
            </div>
            {(quote?.discountInr ?? 0) > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Coupon Discount</span>
                <span className="font-mono">-₹{quote!.discountInr.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between text-neutral-300">
              <span>GST (5%)</span>
              <span className="font-mono">
                {quote ? `₹${quote.taxInr.toLocaleString("en-IN")}` : "Calculated at checkout"}
              </span>
            </div>
            <div className="flex justify-between text-neutral-300">
              <span>Shipping (Free ₹1,999+)</span>
              <span className="font-mono">
                {quote ? (quote.shippingInr === 0 ? "FREE" : `₹${quote.shippingInr}`) : "—"}
              </span>
            </div>
            <div className="flex justify-between text-base font-black text-white border-t border-white/10 pt-3">
              <span>Total</span>
              <span className="font-mono text-amber-400">
                ₹{(quote?.totalInr ?? localSubtotal).toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <Button
            className="w-full"
            disabled={loadingQuote || Boolean(quoteError)}
            onClick={() =>
              navigate("/checkout", {
                state: { couponCode: appliedCoupon },
              })
            }
          >
            {loadingQuote ? "Verifying Stock..." : "Proceed to Checkout"}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </aside>
      </div>
    </div>
  );
}
