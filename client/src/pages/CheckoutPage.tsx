import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, CreditCard, Lock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authApi, ordersApi, paymentsApi } from "@/services/api";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const { user } = useAuthStore();
  const { items, clearCart } = useCartStore();
  const location = useLocation();
  const navigate = useNavigate();

  const initialCoupon = (location.state as { couponCode?: string | null } | null)?.couponCode ?? null;
  const [couponCode, setCouponCode] = useState<string | null>(initialCoupon);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("new");
  const [submitting, setSubmitting] = useState(false);
  const [notes, setNotes] = useState("");
  const [form, setForm] = useState({
    fullName: user?.fullName ?? "",
    phone: user?.phone ?? "",
    addressLine1: "",
    addressLine2: "",
    city: "Chennai",
    state: "Tamil Nadu",
    postalCode: "",
    country: "India",
  });

  const { data: addrRes } = useQuery({
    queryKey: ["checkout-addresses"],
    queryFn: () => authApi.listAddresses(),
    enabled: Boolean(user),
  });

  const addresses = addrRes?.data.addresses ?? [];

  useEffect(() => {
    if (addresses.length > 0 && selectedAddressId === "new") {
      const def = addresses.find((a) => a.isDefault) ?? addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId]);

  const { data: quoteRes, isLoading: quoteLoading, error: quoteErr } = useQuery({
    queryKey: ["checkout-quote", items, couponCode],
    queryFn: () =>
      ordersApi.quote({
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          itemType: i.itemType,
          designId: i.designId,
          designVersionId: i.designVersionId,
        })),
        couponCode,
      }),
    enabled: items.length > 0,
  });

  const quote = quoteRes?.data.quote;

  if (!user) {
    return (
      <div className="d19-container py-20 text-center space-y-4">
        <Lock className="w-8 h-8 text-amber-400 mx-auto" />
        <h1 className="text-2xl font-black uppercase text-white">Sign In To Checkout</h1>
        <p className="text-sm text-[#A3A3A3]">
          Sign in so we can link your order, custom designs, and delivery tracking to your account.
        </p>
        <Button asChild>
          <Link to="/login">Sign In</Link>
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="d19-container py-20 text-center space-y-4">
        <h1 className="text-2xl font-black uppercase text-white">No Items In Checkout</h1>
        <Button asChild>
          <Link to="/shop">Back to Shop</Link>
        </Button>
      </div>
    );
  }

  async function handlePlaceAndPay(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const orderPayload: Record<string, unknown> = {
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          itemType: i.itemType,
          designId: i.designId,
          designVersionId: i.designVersionId,
        })),
        couponCode,
        notes: notes.trim() || undefined,
      };

      if (selectedAddressId !== "new") {
        orderPayload.addressId = selectedAddressId;
      } else {
        orderPayload.shippingAddress = form;
      }

      const orderRes = await ordersApi.createOrder(orderPayload);
      const order = orderRes.data.order;

      const rzpInit = await paymentsApi.createRazorpayOrder(order.id);
      const loaded = await loadRazorpayScript();

      if (!loaded || !window.Razorpay || !rzpInit.data.keyId) {
        toast.info("Order created. Redirecting to order status for payment completion.");
        clearCart();
        navigate(`/account/orders/${order.id}`);
        return;
      }

      const checkout = new window.Razorpay({
        key: rzpInit.data.keyId,
        amount: rzpInit.data.amountPaise,
        currency: rzpInit.data.currency,
        name: "District19",
        description: `Order ${order.orderNumber}`,
        order_id: rzpInit.data.razorpayOrderId,
        prefill: {
          name: user?.fullName,
          email: user?.email,
          contact: user?.phone || form.phone,
        },
        theme: { color: "#FBBF24" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await paymentsApi.verifyPayment({
              orderId: order.id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            clearCart();
            toast.success(`Payment verified for ${order.orderNumber}!`);
            navigate(`/account/orders/${order.id}`);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Payment verification failed");
            navigate(`/account/orders/${order.id}`);
          }
        },
      });

      checkout.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="d19-container py-10 space-y-8">
      <div className="border-b border-white/10 pb-4">
        <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
          SECURE CHECKOUT · INR
        </span>
        <h1 className="text-3xl font-black uppercase text-white">Shipping & Razorpay Payment</h1>
      </div>

      <form onSubmit={handlePlaceAndPay} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Address Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111111] p-6 space-y-4">
            <h2 className="text-sm font-black uppercase text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" /> Delivery Address
            </h2>

            {addresses.length > 0 && (
              <div className="space-y-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`block p-3.5 rounded-lg border cursor-pointer ${
                      selectedAddressId === addr.id
                        ? "border-amber-400 bg-amber-400/10"
                        : "border-white/10 bg-[#181818]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="shippingAddress"
                      value={addr.id}
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {addr.fullName} {addr.label ? `(${addr.label})` : ""}
                      </span>
                      {selectedAddressId === addr.id && (
                        <CheckCircle2 className="w-4 h-4 text-amber-400" />
                      )}
                    </div>
                    <p className="text-xs text-neutral-400 mt-1">
                      {addr.addressLine1}, {addr.city}, {addr.state} — {addr.postalCode}
                    </p>
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedAddressId("new")}
                  className="text-xs font-mono text-amber-400 underline"
                >
                  + Use a different delivery address
                </button>
              </div>
            )}

            {(addresses.length === 0 || selectedAddressId === "new") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2">
                <input
                  required
                  placeholder="Full Name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-white"
                />
                <input
                  required
                  placeholder="Phone (+91...)"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-white"
                />
                <input
                  required
                  placeholder="Address Line 1"
                  value={form.addressLine1}
                  onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-white"
                />
                <input
                  required
                  placeholder="City"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-white"
                />
                <input
                  required
                  placeholder="State"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-white"
                />
                <input
                  required
                  placeholder="Postal Code"
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-white"
                />
              </div>
            )}

            <textarea
              rows={2}
              placeholder="Optional order or production note (e.g. gift packaging, delivery timings)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0A0A0A] border border-white/15 text-xs text-white"
            />
          </div>
        </div>

        {/* Payment Summary Column */}
        <aside className="lg:col-span-5 rounded-xl border border-white/15 bg-[#111111] p-6 space-y-4">
          <h2 className="text-sm font-black uppercase text-white">Verified Server Breakdown</h2>

          {quoteLoading ? (
            <p className="text-xs font-mono text-neutral-400">Calculating INR quote...</p>
          ) : quoteErr ? (
            <div className="space-y-2">
              <p className="text-xs text-red-400">
                {quoteErr instanceof Error ? quoteErr.message : "Could not verify bag stock."}
              </p>
              {couponCode && (
                <button
                  type="button"
                  onClick={() => setCouponCode(null)}
                  className="text-xs font-mono text-amber-400 underline"
                >
                  Clear Coupon
                </button>
              )}
            </div>
          ) : quote ? (
            <div className="space-y-2.5 text-xs">
              {quote.items.map((line) => (
                <div key={`${line.variantId}-${line.designVersionId || "std"}`} className="flex justify-between">
                  <span className="text-neutral-300">
                    {line.productName} ({line.size}) × {line.quantity}
                  </span>
                  <span className="font-mono text-white">
                    ₹{line.lineTotalInr.toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
              <div className="border-t border-white/10 pt-3 flex justify-between text-neutral-400">
                <span>Subtotal</span>
                <span className="font-mono">₹{quote.subtotalInr.toLocaleString("en-IN")}</span>
              </div>
              {quote.discountInr > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({quote.couponCode})</span>
                  <span className="font-mono">-₹{quote.discountInr.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-400">
                <span>GST (5%)</span>
                <span className="font-mono">₹{quote.taxInr.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Shipping</span>
                <span className="font-mono">
                  {quote.shippingInr === 0 ? "FREE" : `₹${quote.shippingInr}`}
                </span>
              </div>
              <div className="border-t border-white/10 pt-3 flex justify-between text-base font-black text-white">
                <span>Payable Total</span>
                <span className="font-mono text-amber-400">
                  ₹{quote.totalInr.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting || quoteLoading || Boolean(quoteErr)}
          >
            <CreditCard className="w-4 h-4" />
            {submitting ? "Creating Order..." : "Pay with Razorpay"}
          </Button>
          <p className="text-[11px] font-mono text-neutral-500 text-center">
            UPI · Cards · NetBanking · Verified via Razorpay HMAC-SHA256
          </p>
        </aside>
      </form>
    </div>
  );
}
