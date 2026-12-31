"use client";

import React, { useState, useEffect, useRef } from "react";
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
  Smartphone,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import siteConfig from "@/config/site";

declare global {
  interface Window {
    Razorpay?: any;
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, isSyncing, subtotal, discount, shippingFee, total, clearCart, appliedCoupon } =
    useCart();
  const { user, isLoading: authLoading, policy, requireAuth, openAuthModal } = useAuth();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const promptedGuardRef = useRef(false);

  // Guest OTP verification state (active only when GUEST_CHECKOUT is enabled)
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpMessage, setOtpMessage] = useState<{ type: "info" | "success" | "error"; text: string } | null>(null);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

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
    paymentMethod: "UPI", // UPI, CARD, NETBANKING
    notes: "",
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("cancelled") === "1") {
        setErrorMessage("Payment was cancelled. Your bag is saved — retry whenever ready.");
      }
    }
  }, []);

  useEffect(() => {
    if (currentStep === 4) {
      void loadRazorpayCheckoutScript();
    }
  }, [currentStep]);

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

  // Guard /checkout according to Customer Access Policy
  const mustLoginToCheckout = !user && (policy.AUTH_POLICY === "strict" || !policy.GUEST_CHECKOUT);

  useEffect(() => {
    if (authLoading) return;
    if (mustLoginToCheckout && !promptedGuardRef.current) {
      promptedGuardRef.current = true;
      requireAuth("checkout", { returnUrl: "/checkout" });
    }
  }, [authLoading, mustLoginToCheckout, requireAuth]);

  // If cart is empty after auth & server cart sync finish, redirect to /cart
  useEffect(() => {
    if (!authLoading && !isSyncing && items.length === 0 && !isSubmitting) {
      router.push("/cart");
    }
  }, [items.length, authLoading, isSyncing, router, isSubmitting]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [otpCooldown]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "phone") {
      setOtpVerified(false);
      setOtpSent(false);
      setOtpMessage(null);
    }
  };

  const handleSendGuestOtp = async () => {
    setOtpMessage(null);
    setDevOtpHint(null);
    setOtpSending(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", phone: formData.phone }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOtpSent(true);
        setOtpCooldown(30);
        setOtpMessage({ type: "info", text: data.message || "OTP sent to your mobile number." });
        if (data.devOtp) setDevOtpHint(String(data.devOtp));
      } else {
        setOtpMessage({ type: "error", text: data.message || "Failed to send OTP." });
      }
    } catch {
      setOtpMessage({ type: "error", text: "Network error sending OTP." });
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyGuestOtp = async () => {
    setOtpMessage(null);
    setOtpVerifying(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", phone: formData.phone, code: otpCode }),
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        setOtpVerified(true);
        setOtpMessage({ type: "success", text: "Mobile number verified." });
      } else {
        setOtpMessage({ type: "error", text: data.message || "Invalid OTP code." });
      }
    } catch {
      setOtpMessage({ type: "error", text: "Network error verifying OTP." });
    } finally {
      setOtpVerifying(false);
    }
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
      if (!user && policy.GUEST_CHECKOUT && !otpVerified) {
        setErrorMessage("Please verify your mobile number via OTP to continue as guest.");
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

    const serializedItems = items.map((i) => {
      const { previewUrl: _previewUrl, backPreviewUrl: _backPreviewUrl, ...design } =
        i.customDesign ?? {};
      return {
        productId: i.productId,
        variantId: i.variantId,
        name: i.name,
        color: i.color,
        size: i.size,
        sku: `${i.productId}-${i.size}`,
        price: i.price,
        expectedUnitPrice: i.price,
        quantity: i.quantity,
        imageUrl: i.imageUrl?.startsWith("data:") ? undefined : i.imageUrl,
        ...(i.isCustom ? { isCustom: true, customDesign: design } : {}),
      };
    });

    const addressPayload = {
      fullName: formData.fullName,
      email: formData.email,
      phone: formData.phone,
      addressLine1: formData.addressLine1,
      addressLine2: formData.addressLine2,
      city: formData.city,
      state: formData.state,
      postalCode: formData.postalCode,
      country: formData.country,
      shippingMethod: formData.shippingMethod,
    };

    try {
      const checkoutRes = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: serializedItems,
          clientTotal: finalTotal,
          shippingAddress: addressPayload,
          paymentMethod: formData.paymentMethod,
          couponCode: appliedCoupon?.code,
          notes: formData.notes,
        }),
      });
      const checkoutData = await checkoutRes.json().catch(() => ({}));
      if (!checkoutRes.ok || !checkoutData?.razorpayOrderId || !checkoutData?.keyId) {
        setErrorMessage(
          checkoutData?.message ||
            "We couldn't start your payment right now. Your bag is saved — please try again."
        );
        setIsSubmitting(false);
        return;
      }

      const scriptReady = await loadRazorpayCheckoutScript();
      if (!scriptReady || !window.Razorpay) {
        setErrorMessage(
          "Payment window could not load. Check your connection or disable script blockers and retry — your bag is saved."
        );
        setIsSubmitting(false);
        return;
      }

      const selectedMethodKey =
        formData.paymentMethod === "CARD"
          ? "card"
          : formData.paymentMethod === "NETBANKING"
            ? "netbanking"
            : "upi";

      let outcomeHandled = false;

      const rzp = new window.Razorpay({
        key: checkoutData.keyId,
        amount: checkoutData.amount,
        currency: checkoutData.currency || "INR",
        name: siteConfig.name,
        description: `Order #${checkoutData.orderNumber}`,
        order_id: checkoutData.razorpayOrderId,
        prefill: {
          name: checkoutData.prefill?.name || formData.fullName,
          email: checkoutData.prefill?.email || formData.email,
          contact: checkoutData.prefill?.contact || formData.phone,
          method: selectedMethodKey,
        },
        config: {
          display: {
            blocks: {
              selected: {
                name:
                  selectedMethodKey === "upi"
                    ? "Pay via UPI"
                    : selectedMethodKey === "card"
                      ? "Pay via Card"
                      : "Pay via Net Banking",
                instruments: [{ method: selectedMethodKey }],
              },
            },
            sequence: ["block.selected"],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        theme: { color: "#FBBF24" },
        modal: {
          ondismiss: async () => {
            if (outcomeHandled) return;
            outcomeHandled = true;
            await fetch("/api/payments/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-district19-client": "web",
              },
              body: JSON.stringify({
                outcome: "cancelled",
                orderNumber: checkoutData.orderNumber,
                razorpay_order_id: checkoutData.razorpayOrderId,
                reason: "Checkout closed by customer",
              }),
            }).catch(() => {});
            setErrorMessage(
              "Payment was cancelled. Your bag is saved — retry whenever ready."
            );
            setIsSubmitting(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          outcomeHandled = true;
          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-district19-client": "web",
              },
              body: JSON.stringify({
                outcome: "success",
                orderNumber: checkoutData.orderNumber,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                method: formData.paymentMethod,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData?.success) {
              setErrorMessage(
                verifyData?.message ||
                  "We couldn't verify your payment automatically. Your bag is preserved — contact support if charged."
              );
              setIsSubmitting(false);
              return;
            }
            clearCart();
            router.push(`/order-confirmation/${checkoutData.orderNumber}`);
          } catch {
            setErrorMessage(
              "Network error while confirming payment. If amount was debited, check My Orders shortly."
            );
            setIsSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", async (resp: any) => {
        if (outcomeHandled) return;
        outcomeHandled = true;
        const reason =
          resp?.error?.description ||
          resp?.error?.reason ||
          "Payment was declined by your bank or UPI app.";
        await fetch("/api/payments/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
          },
          body: JSON.stringify({
            outcome: "failed",
            orderNumber: checkoutData.orderNumber,
            razorpay_order_id: checkoutData.razorpayOrderId,
            reason,
          }),
        }).catch(() => {});
        setErrorMessage(`${reason} Your bag is saved — please try again.`);
        setIsSubmitting(false);
      });

      rzp.open();
    } catch {
      setErrorMessage("Network error while starting payment. Your bag is saved — please try again.");
      setIsSubmitting(false);
    }
  };

  const steps = [
    { num: 1, title: "Contact" },
    { num: 2, title: "Delivery" },
    { num: 3, title: "Shipping" },
    { num: 4, title: "Payment" },
  ];

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-white font-mono text-xs uppercase tracking-widest">
        PREPARING SECURE CHECKOUT...
      </div>
    );
  }

  if (mustLoginToCheckout) {
    return (
      <div className="min-h-[70vh] bg-[#070707] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#0E0E0E] border border-[#262626] p-7 text-center space-y-5 shadow-2xl rounded-sm">
          <div className="w-12 h-12 rounded-full bg-amber-400/10 border border-amber-400/40 flex items-center justify-center mx-auto text-amber-400">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black uppercase tracking-tight text-white">
              Sign in to complete checkout
            </h1>
            <p className="text-xs text-neutral-400 font-mono">
              Your bag ({items.reduce((s, i) => s + i.quantity, 0)} items · {formatCurrency(subtotal)}) is safely preserved.
            </p>
          </div>
          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => openAuthModal("checkout", { returnUrl: "/checkout" })}
              className="w-full min-h-[44px] bg-amber-400 hover:bg-amber-300 text-black font-black uppercase text-xs tracking-wider"
            >
              Sign in / Create Account
            </Button>
            <Link
              href="/cart"
              className="inline-flex min-h-[40px] items-center justify-center text-xs font-mono uppercase tracking-wider text-neutral-400 hover:text-white"
            >
              Return to Bag
            </Link>
          </div>
        </div>
      </div>
    );
  }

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
                    placeholder="+91 94453 77955"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                  />
                </div>

                {!user && policy.GUEST_CHECKOUT && (
                  <div className="p-4 bg-[#141414] border border-[#2a2a2a] space-y-3 rounded-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-amber-400">
                        <Smartphone className="w-4 h-4" />
                        <span>Verify Mobile via OTP (Guest Checkout)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openAuthModal("checkout", { returnUrl: "/checkout" })}
                        className="text-[11px] font-mono text-neutral-300 hover:text-amber-400 underline"
                      >
                        Sign in instead
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        isLoading={otpSending}
                        disabled={otpCooldown > 0 || otpVerified}
                        onClick={handleSendGuestOtp}
                      >
                        {otpVerified
                          ? "VERIFIED ✓"
                          : otpCooldown > 0
                          ? `RESEND IN ${otpCooldown}s`
                          : otpSent
                          ? "RESEND OTP"
                          : "SEND OTP"}
                      </Button>

                      {otpSent && !otpVerified && (
                        <>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            aria-label="6-digit OTP code"
                            placeholder="6-digit OTP"
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            className="w-36 min-h-[36px] bg-[#0B0B0B] border border-[#333] px-3 py-1.5 text-xs font-mono text-white tracking-widest focus:outline-none focus:border-amber-400"
                          />
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            isLoading={otpVerifying}
                            onClick={handleVerifyGuestOtp}
                            className="bg-amber-400 text-black font-bold"
                          >
                            VERIFY
                          </Button>
                        </>
                      )}
                    </div>

                    {otpMessage && (
                      <p
                        className={`text-[11px] font-mono ${
                          otpMessage.type === "success"
                            ? "text-emerald-400"
                            : otpMessage.type === "error"
                            ? "text-red-400"
                            : "text-neutral-300"
                        }`}
                      >
                        {otpMessage.text}
                      </p>
                    )}

                    {devOtpHint && !otpVerified && (
                      <p className="text-[11px] font-mono text-amber-300" data-testid="dev-otp-hint">
                        Dev test OTP: <strong>{devOtpHint}</strong>
                      </p>
                    )}
                  </div>
                )}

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
                          Standard Pan-India Delivery
                        </div>
                        <div className="text-[11px] text-neutral-400 font-mono">
                          {siteConfig.shipping.dispatchLabel}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-white">
                      {subtotal >= siteConfig.shipping.freeShippingThreshold ? "FREE" : `₹${siteConfig.shipping.flatShippingFee}`}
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
                      Size: {it.size}
                      {(it.gsm || it.customDesign?.gsm)
                        ? ` • ${it.gsm || it.customDesign?.gsm} GSM${
                            it.priceSnapshot?.weightLabel ? ` (${it.priceSnapshot.weightLabel})` : ""
                          }`
                        : ""}
                      {` • ${it.color}`}
                      {` • Qty: ${it.quantity}`}
                    </p>
                    {it.isCustom && it.priceSnapshot?.placements && (
                      <p className="text-[10px] font-mono text-neutral-400 truncate">
                        Base ₹{it.priceSnapshot.basePrice}
                        {(() => {
                          const wd = Number(
                            it.priceSnapshot.weightDelta ?? it.priceSnapshot.weightSurcharge ?? 0
                          );
                          if (wd === 0) return "";
                          return wd < 0 ? ` · GSM -₹${Math.abs(wd)}` : ` · GSM +₹${wd}`;
                        })()}
                        {it.priceSnapshot.placements
                          .filter((pl) => pl.price > 0)
                          .map((pl) => ` + ${pl.label} +₹${pl.price}`)
                          .join("")}
                      </p>
                    )}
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
