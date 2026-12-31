"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Truck,
  Lock,
  ArrowRight,
  Smartphone,
  Building2,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import siteConfig from "@/config/site";
import {
  INDIA_CITIES_BY_STATE,
  INDIA_STATES,
  OTHER_LOCATION_LABEL,
  OTHER_LOCATION_VALUE,
} from "@/config/india-locations";

declare global {
  interface Window {
    Cashfree?: (opts: { mode: "sandbox" | "production" }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: "_self" | "_blank" | "_modal";
      }) => Promise<{ error?: { message?: string }; redirect?: boolean; paymentDetails?: any }>;
    };
  }
}

function loadCashfreeSdk(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Cashfree) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Cashfree)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Cashfree));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, isSyncing, subtotal, discount, shippingFee, total, clearCart, appliedCoupon } =
    useCart();
  const { user, isLoading: authLoading, policy, requireAuth, openAuthModal } = useAuth();

  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [saveDetails, setSaveDetails] = useState(true);
  const [savedDefaultFingerprint, setSavedDefaultFingerprint] = useState<string>("");
  const promptedGuardRef = useRef(false);
  const submitLockRef = useRef(false);

  // Guest OTP verification state (active only when GUEST_CHECKOUT is enabled)
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpMessage, setOtpMessage] = useState<{
    type: "info" | "success" | "error";
    text: string;
  } | null>(null);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    addressLine1: "",
    addressLine2: "",
    area: "",
    stateSelect: "",
    customState: "",
    citySelect: "",
    customCity: "",
    postalCode: "",
    instagramUsername: "",
    country: "India",
    shippingMethod: "standard",
    paymentMethod: "UPI", // UPI, CARD, NETBANKING
    notes: "",
  });

  const resolvedState =
    formData.stateSelect === OTHER_LOCATION_VALUE
      ? formData.customState.trim()
      : formData.stateSelect;
  const availableCities =
    formData.stateSelect && formData.stateSelect !== OTHER_LOCATION_VALUE
      ? INDIA_CITIES_BY_STATE[formData.stateSelect] || []
      : [];
  const resolvedCity =
    formData.stateSelect === OTHER_LOCATION_VALUE || formData.citySelect === OTHER_LOCATION_VALUE
      ? formData.customCity.trim()
      : formData.citySelect;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const status = sp.get("payment_status");
      if (status === "cancelled" || sp.get("cancelled") === "1") {
        setErrorMessage("Payment was cancelled. Your bag is saved — retry whenever ready.");
      } else if (status === "failed") {
        setErrorMessage(
          "Payment could not be completed. Your bag is saved — please choose a payment method and try again."
        );
      }
    }
  }, []);

  useEffect(() => {
    if (currentStep === 2) {
      void loadCashfreeSdk();
    }
  }, [currentStep]);

  // Prefill user profile & default saved address from PostgreSQL
  useEffect(() => {
    if (!user) return;
    setFormData((prev) => ({
      ...prev,
      email: user.email || prev.email,
      fullName: prev.fullName || user.name || "",
      phone: prev.phone || user.phone || "",
    }));

    fetch("/api/account/addresses")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.addresses) || data.addresses.length === 0) return;
        const def = data.addresses.find((a: any) => a.isDefault) || data.addresses[0];
        if (!def) return;

        const st = String(def.state || "").trim();
        const ct = String(def.city || "").trim();
        const knownState = INDIA_STATES.includes(st);
        const stateCities = knownState ? INDIA_CITIES_BY_STATE[st] || [] : [];
        const knownCity = knownState && stateCities.includes(ct);

        const parts = String(def.addressLine2 || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const apartment = parts[0] || "";
        const area = parts.slice(1).join(", ");

        setFormData((prev) => ({
          ...prev,
          fullName: prev.fullName || def.fullName || user.name || "",
          phone: prev.phone || def.phone || user.phone || "",
          addressLine1: prev.addressLine1 || def.addressLine1 || "",
          addressLine2: prev.addressLine2 || apartment,
          area: prev.area || area,
          stateSelect: prev.stateSelect || (knownState ? st : st ? OTHER_LOCATION_VALUE : ""),
          customState: prev.customState || (!knownState ? st : ""),
          citySelect: prev.citySelect || (knownCity ? ct : ct ? OTHER_LOCATION_VALUE : ""),
          customCity: prev.customCity || (!knownCity ? ct : ""),
          postalCode: prev.postalCode || def.postalCode || "",
        }));

        setSavedDefaultFingerprint(
          `${def.fullName}|${def.phone}|${def.addressLine1}|${def.addressLine2 || ""}|${ct}|${st}|${def.postalCode}`
        );
      })
      .catch(() => {});
  }, [user]);

  const mustLoginToCheckout = !user && (policy.AUTH_POLICY === "strict" || !policy.GUEST_CHECKOUT);

  useEffect(() => {
    if (authLoading) return;
    if (mustLoginToCheckout && !promptedGuardRef.current) {
      promptedGuardRef.current = true;
      requireAuth("checkout", { returnUrl: "/checkout" });
    }
  }, [authLoading, mustLoginToCheckout, requireAuth]);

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

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      if (name === "stateSelect") {
        return {
          ...prev,
          stateSelect: value,
          customState: value === OTHER_LOCATION_VALUE ? prev.customState : "",
          citySelect: value === OTHER_LOCATION_VALUE ? OTHER_LOCATION_VALUE : "",
          customCity: "",
        };
      }
      if (name === "citySelect") {
        return {
          ...prev,
          citySelect: value,
          customCity: value === OTHER_LOCATION_VALUE ? prev.customCity : "",
        };
      }
      return { ...prev, [name]: value };
    });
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

  const threshold = policy.FREE_SHIPPING_THRESHOLD ?? siteConfig.shipping.freeShippingThreshold;
  const amountToFreeShipping = Math.max(0, threshold - subtotal);
  const totalBagCount = items.reduce((s, i) => s + i.quantity, 0);
  const finalShipping = formData.shippingMethod === "express" ? 149 : shippingFee;
  const finalTotal = Math.max(0, subtotal - discount + finalShipping);

  const handleContinueToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!formData.fullName.trim() || !formData.phone.trim() || !formData.email.trim()) {
      setErrorMessage("Please enter your full name, mobile number, and email address.");
      return;
    }
    if (!user && policy.GUEST_CHECKOUT && !otpVerified) {
      setErrorMessage("Please verify your mobile number via OTP to continue as guest.");
      return;
    }
    if (!formData.addressLine1.trim()) {
      setErrorMessage("Please enter your street address.");
      return;
    }
    if (!resolvedState) {
      setErrorMessage("Please select or enter your State.");
      return;
    }
    if (!resolvedCity) {
      setErrorMessage("Please select or enter your City.");
      return;
    }
    if (!formData.postalCode.trim() || formData.postalCode.trim().length < 4) {
      setErrorMessage("Please enter a valid Pincode.");
      return;
    }

    if (user && saveDetails) {
      const combinedLine2 = [formData.addressLine2.trim(), formData.area.trim()]
        .filter(Boolean)
        .join(", ");
      const fp = `${formData.fullName.trim()}|${formData.phone.trim()}|${formData.addressLine1.trim()}|${combinedLine2}|${resolvedCity}|${resolvedState}|${formData.postalCode.trim()}`;
      if (fp !== savedDefaultFingerprint) {
        await fetch("/api/account/addresses", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
          },
          body: JSON.stringify({
            fullName: formData.fullName.trim(),
            phone: formData.phone.trim(),
            addressLine1: formData.addressLine1.trim(),
            addressLine2: combinedLine2 || undefined,
            city: resolvedCity,
            state: resolvedState,
            postalCode: formData.postalCode.trim(),
            country: formData.country || "India",
            type: "Home",
            isDefault: true,
          }),
        })
          .then((r) => {
            if (r.ok) setSavedDefaultFingerprint(fp);
          })
          .catch(() => {});
      }
    }

    setCurrentStep(2);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePlaceOrder = async () => {
    if (submitLockRef.current || isSubmitting) return;
    submitLockRef.current = true;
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

    const combinedLine2 = [formData.addressLine2.trim(), formData.area.trim()]
      .filter(Boolean)
      .join(", ");

    const addressPayload = {
      fullName: formData.fullName.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      addressLine1: formData.addressLine1.trim(),
      addressLine2: combinedLine2 || undefined,
      area: formData.area.trim() || undefined,
      city: resolvedCity,
      state: resolvedState,
      postalCode: formData.postalCode.trim(),
      instagramUsername: formData.instagramUsername.trim() || undefined,
      country: formData.country,
      shippingMethod: formData.shippingMethod,
    };

    const combinedOrderNotes = [
      formData.notes.trim(),
      formData.instagramUsername.trim()
        ? `Instagram: ${formData.instagramUsername.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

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
          notes: combinedOrderNotes || undefined,
        }),
      });
      const checkoutData = await checkoutRes.json().catch(() => ({}));
      if (!checkoutRes.ok || !checkoutData?.paymentSessionId) {
        setErrorMessage(
          checkoutData?.message ||
            "We couldn't start your payment right now. Your bag is saved — please try again."
        );
        submitLockRef.current = false;
        setIsSubmitting(false);
        return;
      }

      const sdkLoaded = await loadCashfreeSdk();
      if (!sdkLoaded || !window.Cashfree) {
        setErrorMessage(
          "Payment window could not load. Check your connection or disable script blockers and retry — your bag is saved."
        );
        submitLockRef.current = false;
        setIsSubmitting(false);
        return;
      }

      const cashfree = window.Cashfree({
        mode: checkoutData.mode === "sandbox" ? "sandbox" : "production",
      });

      const sdkResult = await cashfree.checkout({
        paymentSessionId: checkoutData.paymentSessionId,
        redirectTarget: "_self",
      });

      if (sdkResult?.error) {
        const msg = sdkResult.error.message || "Payment was cancelled or could not proceed.";
        await fetch("/api/payments/cashfree/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
          },
          body: JSON.stringify({
            orderNumber: checkoutData.orderNumber,
            outcome: msg.toLowerCase().includes("cancel") ? "cancelled" : "failed",
            reason: msg,
          }),
        }).catch(() => {});
        setErrorMessage(`${msg} Your bag is saved — please try again.`);
        submitLockRef.current = false;
        setIsSubmitting(false);
        return;
      }

      if (sdkResult?.paymentDetails) {
        const verifyRes = await fetch("/api/payments/cashfree/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
          },
          body: JSON.stringify({
            orderNumber: checkoutData.orderNumber,
            outcome: "verify",
          }),
        });
        const verifyData = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || !verifyData?.success) {
          setErrorMessage(
            verifyData?.message ||
              "We couldn't confirm your payment yet. Your bag is preserved — check My Orders shortly."
          );
          submitLockRef.current = false;
          setIsSubmitting(false);
          return;
        }
        clearCart();
        router.push(`/order-confirmation/${encodeURIComponent(checkoutData.orderNumber)}?paid=1`);
      }
    } catch {
      setErrorMessage("Network error while starting payment. Your bag is saved — please try again.");
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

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
              Your bag ({totalBagCount} items · {formatCurrency(subtotal)}) is safely preserved.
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

  const selectClass =
    "w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-sm text-white focus:outline-none focus:border-amber-400 rounded-sm";

  return (
    <div className="min-h-screen bg-[#070707] py-8 sm:py-12">
      <div className="d19-container space-y-6 sm:space-y-8">
        {/* Top Checkout Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222222] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">
                CHECKOUT
              </h1>
              <span className="text-xs font-mono text-[#FBBF24] bg-[#141414] px-2.5 py-0.5 border border-[#262626] rounded">
                {totalBagCount} {totalBagCount === 1 ? "item" : "items"} · {formatCurrency(subtotal)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
            <Lock className="w-4 h-4" />
            <span className="hidden sm:inline">256-BIT ENCRYPTED</span>
          </div>
        </div>

        {/* Free Shipping Banner */}
        <div className="p-3.5 sm:p-4 bg-[#0E0E0E] border border-[#222222] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-neutral-200">
            <Truck className="w-4 h-4 text-[#FBBF24] shrink-0" />
            {amountToFreeShipping > 0 ? (
              <span>
                Add <strong className="text-[#FBBF24]">{formatCurrency(amountToFreeShipping)}</strong> more to get{" "}
                <strong className="text-white">FREE shipping</strong> (on orders of{" "}
                {formatCurrency(threshold)} and above)
              </span>
            ) : (
              <span className="text-emerald-400 font-semibold">
                You unlocked FREE Pan-India shipping on this order!
              </span>
            )}
          </div>
          <Link
            href="/shop"
            className="text-xs font-mono font-bold uppercase tracking-wider text-[#FBBF24] hover:underline shrink-0"
          >
            Shop more tees →
          </Link>
        </div>

        {/* Step Indicators */}
        <div className="grid grid-cols-2 gap-2 max-w-md mx-auto">
          {[
            { num: 1 as const, title: "Shipping & Contact" },
            { num: 2 as const, title: "Payment" },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < currentStep) setCurrentStep(s.num);
              }}
              disabled={s.num > currentStep}
              className={`py-2.5 text-center text-xs font-mono font-bold uppercase border transition-colors ${
                currentStep === s.num
                  ? "bg-white text-black border-white"
                  : currentStep > s.num
                    ? "bg-[#141414] text-neutral-300 border-neutral-700 hover:border-white"
                    : "bg-transparent text-neutral-500 border-[#1a1a1a] cursor-not-allowed"
              }`}
            >
              STEP {s.num}: {s.title}
            </button>
          ))}
        </div>

        {/* Main Grid: Form (7 cols) & Summary (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-7 bg-[#0E0E0E] border border-[#222222] p-5 sm:p-8 space-y-6">
            {errorMessage && (
              <div className="p-4 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
                {errorMessage}
              </div>
            )}

            {/* STEP 1: FULL CHECKOUT FORM */}
            {currentStep === 1 && (
              <form onSubmit={handleContinueToPayment} className="space-y-4 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222] pb-3.5">
                  <h2 className="text-base font-black uppercase text-white">
                    Delivery & Contact Details
                  </h2>
                  <span className="text-[11px] font-mono text-neutral-400">
                    Fields marked <span className="text-[#FBBF24]">*</span> are required.
                  </span>
                </div>

                <Input
                  label="Full Name *"
                  name="fullName"
                  placeholder="e.g. Girikumaran MS"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Mobile Number *"
                    type="tel"
                    name="phone"
                    placeholder="+91 94453 77955"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                  />
                  <Input
                    label="Email *"
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    value={formData.email}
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

                <Input
                  label="Address *"
                  name="addressLine1"
                  placeholder="House / Building No., Street Name"
                  value={formData.addressLine1}
                  onChange={handleChange}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Apartment / House (optional)"
                    name="addressLine2"
                    placeholder="Flat, Floor, Landmark"
                    value={formData.addressLine2}
                    onChange={handleChange}
                  />
                  <Input
                    label="Area (optional)"
                    name="area"
                    placeholder="Locality / Colony / Sector"
                    value={formData.area}
                    onChange={handleChange}
                  />
                </div>

                {/* State & City */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-state"
                      className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
                    >
                      State *
                    </label>
                    <select
                      id="checkout-state"
                      name="stateSelect"
                      value={formData.stateSelect}
                      onChange={handleChange}
                      className={selectClass}
                      required
                    >
                      <option value="">Select state</option>
                      {INDIA_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                      <option value={OTHER_LOCATION_VALUE}>{OTHER_LOCATION_LABEL}</option>
                    </select>
                    {formData.stateSelect === OTHER_LOCATION_VALUE && (
                      <input
                        type="text"
                        name="customState"
                        placeholder="Type your state / UT"
                        value={formData.customState}
                        onChange={handleChange}
                        className={`${selectClass} mt-2`}
                        required
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-city"
                      className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
                    >
                      City *
                    </label>
                    {formData.stateSelect === OTHER_LOCATION_VALUE ? (
                      <input
                        id="checkout-city"
                        type="text"
                        name="customCity"
                        placeholder="Type your city"
                        value={formData.customCity}
                        onChange={handleChange}
                        className={selectClass}
                        required
                      />
                    ) : (
                      <>
                        <select
                          id="checkout-city"
                          name="citySelect"
                          value={formData.citySelect}
                          onChange={handleChange}
                          className={selectClass}
                          disabled={!formData.stateSelect}
                          required
                        >
                          <option value="">Select city</option>
                          {availableCities.map((ct) => (
                            <option key={ct} value={ct}>
                              {ct}
                            </option>
                          ))}
                          <option value={OTHER_LOCATION_VALUE}>{OTHER_LOCATION_LABEL}</option>
                        </select>
                        {formData.citySelect === OTHER_LOCATION_VALUE && (
                          <input
                            type="text"
                            name="customCity"
                            placeholder="Type your city"
                            value={formData.customCity}
                            onChange={handleChange}
                            className={`${selectClass} mt-2`}
                            required
                          />
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Pincode *"
                    name="postalCode"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="e.g. 600001"
                    value={formData.postalCode}
                    onChange={handleChange}
                    required
                  />
                  <Input
                    label="Instagram Username (optional)"
                    name="instagramUsername"
                    placeholder="e.g. @district19_official_2"
                    value={formData.instagramUsername}
                    onChange={handleChange}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-notes"
                    className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
                  >
                    Order Notes (optional)
                  </label>
                  <textarea
                    id="checkout-notes"
                    name="notes"
                    rows={2}
                    maxLength={500}
                    placeholder="Delivery instructions or custom order notes..."
                    value={formData.notes}
                    onChange={handleChange}
                    className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-amber-400 rounded-sm"
                  />
                </div>

                {/* Save details for future orders */}
                <label className="flex items-start gap-3 p-3.5 bg-[#121212] border border-[#242424] rounded-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveDetails}
                    onChange={(e) => setSaveDetails(e.target.checked)}
                    className="mt-0.5 accent-amber-400 w-4 h-4 shrink-0"
                  />
                  <div className="text-xs leading-relaxed">
                    <span className="font-bold text-white block">
                      Save these details for future orders
                    </span>
                    <span className="text-neutral-400">
                      We&apos;ll fill them in for you next time. Remove them anytime from{" "}
                      <Link
                        href="/account/profile"
                        className="text-[#FBBF24] hover:underline"
                      >
                        My Profile
                      </Link>
                      .
                    </span>
                  </div>
                </label>

                <div className="pt-2 flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="w-full sm:w-auto px-8 flex items-center justify-center gap-2"
                  >
                    <span>Continue to Payment</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            )}

            {/* STEP 2: PAYMENT */}
            {currentStep === 2 && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-b border-[#222] pb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black uppercase text-white">
                      Select Payment Method
                    </h2>
                    <p className="text-xs text-neutral-400 mt-1">
                      Complete your order securely via Cashfree Payments (UPI, Cards, Net Banking).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs font-mono uppercase text-[#FBBF24] hover:underline"
                  >
                    Edit Details
                  </button>
                </div>

                {/* Delivery preview */}
                <div className="p-3.5 bg-[#121212] border border-[#242424] rounded-sm text-xs font-mono text-neutral-300 space-y-1">
                  <div className="text-white font-bold uppercase">
                    Delivering to {formData.fullName} · {formData.phone}
                  </div>
                  <div>
                    {formData.addressLine1}
                    {formData.addressLine2 ? `, ${formData.addressLine2}` : ""}
                    {formData.area ? `, ${formData.area}` : ""}, {resolvedCity}, {resolvedState} -{" "}
                    {formData.postalCode}
                  </div>
                  <div className="text-neutral-400 pt-1">
                    {siteConfig.shipping.dispatchLabel} ·{" "}
                    {finalShipping === 0
                      ? "FREE Standard Shipping"
                      : `Standard Shipping ${formatCurrency(finalShipping)}`}
                  </div>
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
                    <Building2 className="w-4 h-4 text-neutral-400" />
                  </label>
                </div>

                <div className="pt-4 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-[#222]">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentStep(1)}
                  >
                    Back to Delivery Details
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    isLoading={isSubmitting}
                    onClick={handlePlaceOrder}
                    className="w-full sm:w-auto px-8 text-xs tracking-widest bg-white text-black hover:bg-neutral-200"
                  >
                    CONFIRM & PAY {formatCurrency(finalTotal)}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Bag Summary (5 cols) */}
          <div className="lg:col-span-5 bg-[#0E0E0E] border border-[#222222] p-5 sm:p-6 space-y-6 lg:sticky lg:top-24">
            <div className="flex items-center justify-between border-b border-[#222] pb-3">
              <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
                Bag Summary ({totalBagCount})
              </h4>
              <Link
                href="/cart"
                className="text-[11px] font-mono uppercase text-neutral-400 hover:text-white underline"
              >
                Edit Bag
              </Link>
            </div>

            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {items.map((it) => (
                <div key={it.id} className="flex gap-3 items-center">
                  <div className="relative w-12 aspect-[4/5] bg-neutral-900 overflow-hidden flex-shrink-0 border border-[#222]">
                    <Image
                      src={it.imageUrl || "/images/tee-boxy/front.webp"}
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
                      {it.gsm || it.customDesign?.gsm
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
          </div>
        </div>
      </div>
    </div>
  );
}
