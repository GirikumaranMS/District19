"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  CreditCard,
  Truck,
  CheckCircle2,
  Lock,
  ArrowLeft,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { loadRazorpayScript } from "@/lib/payments/load-razorpay";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, discount, shippingFee, total, clearCart, appliedCoupon } = useCart();
  const { user } = useAuth();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Form states
  const [formData, setFormData] = useState({
    email: "",
    phone: "",
    fullName: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "Karnataka",
    postalCode: "",
    country: "India",
    shippingMethod: "standard", // standard, express
    paymentMethod: "UPI", // UPI, CARD, NETBANKING, COD
    notes: "",
  });

  // Prefill if logged in
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        email: user.email || prev.email,
        fullName: user.name || prev.fullName,
        phone: user.phone || prev.phone,
      }));
    }
  }, [user]);

  // If cart is empty, redirect
  useEffect(() => {
    if (items.length === 0 && !isSubmitting) {
      router.push("/cart");
    }
  }, [items, router, isSubmitting]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const finalShipping = formData.shippingMethod === "express" ? 149 : shippingFee;
  const finalTotal = Math.max(0, subtotal - discount + finalShipping);

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (currentStep === 1) {
      if (!formData.email || !formData.phone || !formData.fullName) {
        setErrorMessage("Please complete all required contact fields.");
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (!formData.addressLine1 || !formData.city || !formData.postalCode) {
        setErrorMessage("Please complete your delivery address details.");
        return;
      }
      setCurrentStep(3);
    } else if (currentStep === 3) {
      setCurrentStep(4);
    }
  };

  const handlePlaceOrder = async () => {
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            name: i.name,
            color: i.color,
            size: i.size,
            sku: `${i.productId}-${i.size}`,
            price: i.price,
            quantity: i.quantity,
            imageUrl: i.imageUrl,
          })),
          shippingAddress: {
            fullName: formData.fullName,
            email: formData.email,
            phone: formData.phone,
            addressLine1: formData.addressLine1,
            addressLine2: formData.addressLine2,
            city: formData.city,
            state: formData.state,
            postalCode: formData.postalCode,
            country: formData.country,
          },
          paymentMethod: formData.paymentMethod,
          couponCode: appliedCoupon?.code,
          notes: formData.notes,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Failed to process order. Please check details.");
        setIsSubmitting(false);
        return;
      }

      const orderNumber = data.orderNumber;

      // 1. Cash on Delivery (COD) -> Complete immediately
      if (formData.paymentMethod === "COD") {
        clearCart();
        router.push(`/order-confirmation/${orderNumber}`);
        return;
      }

      // 2. Online Payment (UPI, CARD, NETBANKING) via Razorpay
      const rzpOrderRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          amount: finalTotal,
          notes: {
            customerName: formData.fullName,
            customerEmail: formData.email,
            customerPhone: formData.phone,
          },
        }),
      });

      const rzpData = await rzpOrderRes.json();

      // If in Simulator / Local Mock Mode (no live keys active yet)
      if (rzpData.order?.isMock) {
        // Automatically verify simulated payment
        await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderNumber,
            razorpayOrderId: rzpData.order.id,
            razorpayPaymentId: `sim_pay_${Date.now()}`,
            razorpaySignature: "simulated_signature",
          }),
        });

        clearCart();
        router.push(`/order-confirmation/${orderNumber}`);
        return;
      }

      // Live Razorpay Mode: Load official Checkout SDK modal
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !(window as any).Razorpay) {
        setErrorMessage("Could not load secure payment gateway. Please check your internet connection.");
        setIsSubmitting(false);
        return;
      }

      const options = {
        key: rzpData.keyId,
        amount: rzpData.order.amount,
        currency: rzpData.order.currency || "INR",
        name: "District19 Streetwear",
        description: `Order #${orderNumber}`,
        image: "/images/logo.png",
        order_id: rzpData.order.id,
        handler: async function (paymentResponse: any) {
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderNumber,
                razorpayOrderId: paymentResponse.razorpay_order_id,
                razorpayPaymentId: paymentResponse.razorpay_payment_id,
                razorpaySignature: paymentResponse.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              clearCart();
              router.push(`/order-confirmation/${orderNumber}`);
            } else {
              setErrorMessage(verifyData.message || "Payment verification failed. Please contact support.");
              setIsSubmitting(false);
            }
          } catch (err: any) {
            setErrorMessage("Payment verification failed. Please reach out with reference #" + orderNumber);
            setIsSubmitting(false);
          }
        },
        prefill: {
          name: formData.fullName,
          email: formData.email,
          contact: formData.phone,
        },
        theme: {
          color: "#0A0A0A",
        },
        modal: {
          ondismiss: function () {
            setIsSubmitting(false);
          },
        },
      };

      const rzpInstance = new (window as any).Razorpay(options);
      rzpInstance.on("payment.failed", function (response: any) {
        setErrorMessage(response.error?.description || "Payment was declined by your bank.");
        setIsSubmitting(false);
      });
      rzpInstance.open();
    } catch (err: any) {
      setErrorMessage(err.message || "Network error. Please try again.");
      setIsSubmitting(false);
    }
  };

  const steps = [
    { num: 1, title: "Contact" },
    { num: 2, title: "Delivery" },
    { num: 3, title: "Shipping" },
    { num: 4, title: "Payment" },
  ];

  return (
    <div className="min-h-screen bg-[#070707] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Minimal Checkout Header */}
        <div className="flex items-center justify-between border-b border-[#222222] pb-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl font-black tracking-tighter text-white uppercase">
              DISTRICT<span className="text-neutral-400">19</span>
            </span>
            <span className="text-[10px] font-mono text-neutral-400 bg-[#141414] px-2 py-0.5 border border-[#222]">
              CHECKOUT
            </span>
          </Link>

          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
            <Lock className="w-4 h-4" />
            <span className="hidden sm:inline">256-BIT ENCRYPTED</span>
          </div>
        </div>

        {/* Step Progression Indicators */}
        <div className="grid grid-cols-4 gap-2 max-w-xl mx-auto">
          {steps.map((s) => (
            <button
              key={s.num}
              onClick={() => {
                if (s.num < currentStep) setCurrentStep(s.num);
              }}
              disabled={s.num > currentStep}
              className={`py-2 text-center text-xs font-mono font-bold uppercase border transition-colors ${
                currentStep === s.num
                  ? "bg-white text-black border-white"
                  : currentStep > s.num
                  ? "bg-[#141414] text-neutral-300 border-neutral-700 hover:border-white"
                  : "bg-transparent text-neutral-600 border-[#1a1a1a] cursor-not-allowed"
              }`}
            >
              <span className="hidden sm:inline">STEP {s.num}: </span>
              {s.title}
            </button>
          ))}
        </div>

        {/* Main Grid: Forms (7 cols) & Summary (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Multi-step Form */}
          <div className="lg:col-span-7 bg-[#0E0E0E] border border-[#222222] p-6 sm:p-8 space-y-6">
            {errorMessage && (
              <div className="p-4 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
                {errorMessage}
              </div>
            )}

            {/* STEP 1: CONTACT */}
            {currentStep === 1 && (
              <form onSubmit={handleNextStep} className="space-y-5 animate-fade-in">
                <div className="border-b border-[#222] pb-4">
                  <h3 className="text-base font-black uppercase text-white">
                    Step 1: Contact Information
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1">
                    We will send order confirmation & tracking details here.
                  </p>
                </div>

                <Input
                  label="Full Name"
                  name="fullName"
                  placeholder="e.g. Girikumaran MS"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Email Address"
                    type="email"
                    name="email"
                    placeholder="girims2001@gmail.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                  <Input
                    label="Phone Number"
                    type="tel"
                    name="phone"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="pt-4 flex justify-end">
                  <Button type="submit" variant="primary" size="md" className="flex items-center gap-2">
                    <span>CONTINUE TO DELIVERY</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            )}

            {/* STEP 2: DELIVERY ADDRESS */}
            {currentStep === 2 && (
              <form onSubmit={handleNextStep} className="space-y-5 animate-fade-in">
                <div className="border-b border-[#222] pb-4">
                  <h3 className="text-base font-black uppercase text-white">
                    Step 2: Delivery Address
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1">
                    Enter the destination address where pieces will be delivered.
                  </p>
                </div>

                <Input
                  label="Street Address / House / Flat No."
                  name="addressLine1"
                  placeholder="e.g. 19 District Avenue, Tower 2"
                  value={formData.addressLine1}
                  onChange={handleChange}
                  required
                />

                <Input
                  label="Apartment, Suite, Landmark (Optional)"
                  name="addressLine2"
                  placeholder="e.g. Near Metro Pillar 140"
                  value={formData.addressLine2}
                  onChange={handleChange}
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <Input
                    label="City"
                    name="city"
                    placeholder="Bengaluru"
                    value={formData.city}
                    onChange={handleChange}
                    required
                  />
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                      State
                    </label>
                    <input
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-sm text-white focus:outline-none focus:border-white"
                      required
                    />
                  </div>
                  <Input
                    label="Postal PIN Code"
                    name="postalCode"
                    placeholder="560100"
                    value={formData.postalCode}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentStep(1)}
                  >
                    Back to Contact
                  </Button>
                  <Button type="submit" variant="primary" size="md" className="flex items-center gap-2">
                    <span>CONTINUE TO SHIPPING</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            )}

            {/* STEP 3: SHIPPING SPEED */}
            {currentStep === 3 && (
              <form onSubmit={handleNextStep} className="space-y-5 animate-fade-in">
                <div className="border-b border-[#222] pb-4">
                  <h3 className="text-base font-black uppercase text-white">
                    Step 3: Shipping Method
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1">
                    Select your preferred courier transit speed.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Standard Option */}
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      formData.shippingMethod === "standard"
                        ? "bg-[#161616] border-white"
                        : "bg-[#111111] border-[#262626] hover:border-[#444]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        value="standard"
                        checked={formData.shippingMethod === "standard"}
                        onChange={handleChange}
                        className="accent-white"
                      />
                      <div>
                        <div className="text-xs font-bold uppercase text-white">
                          Standard Bluedart Surface Delivery
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          Delivered in 3–4 business days
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-white">
                      {subtotal >= 999 ? "FREE" : "₹99"}
                    </span>
                  </label>

                  {/* Express Option */}
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      formData.shippingMethod === "express"
                        ? "bg-[#161616] border-white"
                        : "bg-[#111111] border-[#262626] hover:border-[#444]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        value="express"
                        checked={formData.shippingMethod === "express"}
                        onChange={handleChange}
                        className="accent-white"
                      />
                      <div>
                        <div className="text-xs font-bold uppercase text-white flex items-center gap-1.5">
                          <span>Express Air Priority</span>
                          <span className="text-[9px] bg-amber-400 text-black px-1.5 py-0.2 font-mono font-bold">FAST</span>
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          Guaranteed dispatch in 12h • Delivered in 1–2 business days
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-white">
                      ₹149
                    </span>
                  </label>
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentStep(2)}
                  >
                    Back to Address
                  </Button>
                  <Button type="submit" variant="primary" size="md" className="flex items-center gap-2">
                    <span>CONTINUE TO PAYMENT</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            )}

            {/* STEP 4: PAYMENT */}
            {currentStep === 4 && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-b border-[#222] pb-4">
                  <h3 className="text-base font-black uppercase text-white">
                    Step 4: Payment Method
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1">
                    Select your preferred secure payment mode.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* UPI */}
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      formData.paymentMethod === "UPI"
                        ? "bg-[#161616] border-white"
                        : "bg-[#111111] border-[#262626] hover:border-[#444]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="UPI"
                        checked={formData.paymentMethod === "UPI"}
                        onChange={handleChange}
                        className="accent-white"
                      />
                      <div>
                        <div className="text-xs font-bold uppercase text-white">
                          UPI Instant Payment (GPay, PhonePe, Paytm, QR)
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          Zero transaction fee • Instant confirmation
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono bg-emerald-950 text-emerald-400 px-2 py-0.5 border border-emerald-800">
                      RECOMMENDED
                    </span>
                  </label>

                  {/* Credit / Debit Cards */}
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      formData.paymentMethod === "CARD"
                        ? "bg-[#161616] border-white"
                        : "bg-[#111111] border-[#262626] hover:border-[#444]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="CARD"
                        checked={formData.paymentMethod === "CARD"}
                        onChange={handleChange}
                        className="accent-white"
                      />
                      <div>
                        <div className="text-xs font-bold uppercase text-white">
                          Credit / Debit Card
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          Visa, Mastercard, RuPay, Amex
                        </div>
                      </div>
                    </div>
                    <CreditCard className="w-4 h-4 text-neutral-400" />
                  </label>

                  {/* NetBanking */}
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      formData.paymentMethod === "NETBANKING"
                        ? "bg-[#161616] border-white"
                        : "bg-[#111111] border-[#262626] hover:border-[#444]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="NETBANKING"
                        checked={formData.paymentMethod === "NETBANKING"}
                        onChange={handleChange}
                        className="accent-white"
                      />
                      <div>
                        <div className="text-xs font-bold uppercase text-white">
                          Net Banking
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          All Major Indian Banks
                        </div>
                      </div>
                    </div>
                  </label>

                  {/* Cash On Delivery */}
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      formData.paymentMethod === "COD"
                        ? "bg-[#161616] border-white"
                        : "bg-[#111111] border-[#262626] hover:border-[#444]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="COD"
                        checked={formData.paymentMethod === "COD"}
                        onChange={handleChange}
                        className="accent-white"
                      />
                      <div>
                        <div className="text-xs font-bold uppercase text-white">
                          Cash on Delivery (COD)
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          Pay upon parcel arrival at doorstep
                        </div>
                      </div>
                    </div>
                  </label>
                </div>

                <div className="pt-4 flex items-center justify-between border-t border-[#222]">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentStep(3)}
                  >
                    Back to Shipping
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    isLoading={isSubmitting}
                    onClick={handlePlaceOrder}
                    className="px-8 text-xs tracking-widest bg-white text-black hover:bg-neutral-200"
                  >
                    CONFIRM & PAY {formatCurrency(finalTotal)}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Order Summary (5 cols) */}
          <div className="lg:col-span-5 bg-[#0E0E0E] border border-[#222222] p-6 space-y-6 sticky top-8">
            <div className="flex items-center justify-between border-b border-[#222] pb-3">
              <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
                Bag Summary ({items.reduce((s, i) => s + i.quantity, 0)})
              </h4>
              <Link href="/cart" className="text-[11px] font-mono uppercase text-neutral-400 hover:text-white underline">
                Edit Bag
              </Link>
            </div>

            {/* Items list preview */}
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {items.map((it) => (
                <div key={it.id} className="flex gap-3 items-center">
                  <div className="relative w-12 aspect-[4/5] bg-neutral-900 overflow-hidden flex-shrink-0 border border-[#222]">
                    <Image
                      src={it.imageUrl || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200&q=80"}
                      alt={it.name}
                      fill
                      className="object-cover"
                      sizes="50px"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h5 className="text-xs font-bold uppercase text-white truncate">
                      {it.name}
                    </h5>
                    <p className="text-[10px] font-mono text-neutral-400">
                      Size: {it.size} | Qty: {it.quantity}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-white">
                    {formatCurrency(it.price * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Calculations Breakdown */}
            <div className="space-y-2 text-xs text-neutral-300 pt-4 border-t border-[#222]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-white">{formatCurrency(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono">-{formatCurrency(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-mono text-white">
                  {finalShipping === 0 ? (
                    <strong className="text-emerald-400 uppercase">FREE</strong>
                  ) : (
                    formatCurrency(finalShipping)
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Estimated Taxes</span>
                <span className="font-mono text-neutral-400">Included</span>
              </div>

              <div className="flex justify-between text-base font-bold text-white pt-4 border-t border-[#222]">
                <span className="uppercase tracking-wider">Total Payable</span>
                <span className="font-mono text-lg">{formatCurrency(finalTotal)}</span>
              </div>
            </div>

            {/* Delivery address preview if filled */}
            {formData.addressLine1 && (
              <div className="p-3 bg-[#141414] border border-[#222] text-[11px] font-mono text-neutral-400 space-y-1">
                <span className="text-white font-bold uppercase block">Shipping to:</span>
                <p className="truncate">
                  {formData.fullName} • {formData.addressLine1}, {formData.city} ({formData.postalCode})
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
