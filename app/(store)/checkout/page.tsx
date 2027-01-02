"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Lock,
  Smartphone,
  AlertTriangle,
  MapPin,
  Tag,
  X,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useAuth } from "@/lib/store/auth-context";
import { formatCurrency } from "@/lib/utils";
import siteConfig from "@/config/site";
import {
  SearchableLocationSelect,
  type LocationOption,
} from "@/components/checkout/SearchableLocationSelect";
import { trackStoreEvent } from "@/lib/analytics/client";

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

function splitName(full: string): { firstName: string; lastName: string } {
  const clean = full.trim().replace(/\s+/g, " ");
  if (!clean) return { firstName: "", lastName: "" };
  const parts = clean.split(" ");
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
}

const lightInputClass =
  "w-full h-11 rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 transition-colors";

const lightLabelClass = "block text-xs font-medium text-neutral-600 mb-1.5";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    isSyncing,
    subtotal,
    discount,
    shippingFee,
    clearCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
  } = useCart();
  const { user, isLoading: authLoading, policy, requireAuth, openAuthModal } = useAuth();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [saveDetails, setSaveDetails] = useState(true);
  const [marketingOptIn, setMarketingOptIn] = useState(true);
  const [savedDefaultFingerprint, setSavedDefaultFingerprint] = useState<string>("");
  const promptedGuardRef = useRef(false);
  const submitLockRef = useRef(false);

  // Coupon state inside Payment section
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Billing address state
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState({
    fullName: "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
  });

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
    firstName: "",
    lastName: "",
    company: "",
    phone: "",
    email: "",
    addressLine1: "",
    addressLine2: "",
    stateId: "",
    stateName: "",
    districtId: "",
    districtName: "",
    cityId: "",
    cityName: "",
    postalCode: "",
    country: "India",
    shippingMethod: "standard",
    paymentMethod: "UPI", // UPI, CARD, NETBANKING
  });

  const [stateOptions, setStateOptions] = useState<LocationOption[]>([]);
  const [districtOptions, setDistrictOptions] = useState<LocationOption[]>([]);
  const [cityOptions, setCityOptions] = useState<LocationOption[]>([]);
  const [pincodeCities, setPincodeCities] = useState<LocationOption[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [pincodeLookupStatus, setPincodeLookupStatus] = useState<{
    loading: boolean;
    error: string | null;
    hint: string | null;
  }>({ loading: false, error: null, hint: null });

  const [shippingQuote, setShippingQuote] = useState<{
    loading: boolean;
    ok: boolean;
    serviceable: boolean;
    code?: string;
    message?: string;
    ruleSource?: string;
    baseShippingCharge?: number;
    freeShippingMinOrder?: number | null;
    freeShippingApplied?: boolean;
    shippingFee: number | null;
  }>({
    loading: false,
    ok: true,
    serviceable: true,
    shippingFee: null,
  });

  const resolvedState = formData.stateName.trim();
  const resolvedDistrict = formData.districtName.trim();
  const resolvedCity = formData.cityName.trim();
  const resolvedFullName = [formData.firstName.trim(), formData.lastName.trim()]
    .filter(Boolean)
    .join(" ");

  const checkoutTrackedRef = useRef(false);
  useEffect(() => {
    void loadCashfreeSdk();
  }, []);

  useEffect(() => {
    if (checkoutTrackedRef.current || isSyncing || items.length === 0) return;
    checkoutTrackedRef.current = true;
    trackStoreEvent({
      eventType: "BEGIN_CHECKOUT",
      metadata: {
        itemCount: items.length,
        subtotal,
      },
    });
  }, [items.length, isSyncing, subtotal]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const status = sp.get("payment_status");
      const retryOrder = sp.get("retryOrder");
      if (status === "cancelled" || sp.get("cancelled") === "1") {
        setErrorMessage("Payment was cancelled. Your bag is saved — retry whenever ready.");
      } else if (status === "failed") {
        setErrorMessage(
          "Payment could not be completed. Your bag is saved — please choose a payment method and try again."
        );
      } else if (retryOrder) {
        setErrorMessage(
          `Retrying payment for order #${retryOrder.replace(/^#+/, "")}. Complete checkout below to place your order.`
        );
      }
    }
  }, []);

  // Load States list once on mount
  useEffect(() => {
    setLoadingStates(true);
    fetch("/api/locations/states")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.states && Array.isArray(data.states)) {
          setStateOptions(
            data.states.map((s: any) => ({
              id: s.id,
              name: s.name,
              meta: s.type === "UNION_TERRITORY" ? "UT" : undefined,
            }))
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoadingStates(false));
  }, []);

  // Load Districts whenever State changes
  useEffect(() => {
    const key = formData.stateId || formData.stateName;
    if (!key) {
      setDistrictOptions([]);
      return;
    }
    setLoadingDistricts(true);
    fetch(`/api/locations/districts?stateId=${encodeURIComponent(key)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.districts && Array.isArray(data.districts)) {
          setDistrictOptions(data.districts.map((d: any) => ({ id: d.id, name: d.name })));
        } else {
          setDistrictOptions([]);
        }
      })
      .catch(() => setDistrictOptions([]))
      .finally(() => setLoadingDistricts(false));
  }, [formData.stateId, formData.stateName]);

  // Load Cities whenever District changes
  useEffect(() => {
    if (!formData.districtId) {
      setCityOptions(pincodeCities);
      return;
    }
    setLoadingCities(true);
    fetch(`/api/locations/cities?districtId=${encodeURIComponent(formData.districtId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const districtCities: LocationOption[] = Array.isArray(data?.cities)
          ? data.cities.map((c: any) => ({
              id: c.id,
              name: c.name,
              meta: c.isMajorCity ? "Major" : undefined,
            }))
          : [];
        if (pincodeCities.length > 0) {
          const pinIds = new Set(pincodeCities.map((c) => c.id));
          const merged = [
            ...pincodeCities.filter(
              (pc) => !pc.meta || districtCities.some((dc) => dc.id === pc.id)
            ),
            ...districtCities.filter((dc) => !pinIds.has(dc.id)),
          ];
          setCityOptions(merged.length > 0 ? merged : districtCities);
        } else {
          setCityOptions(districtCities);
        }
      })
      .catch(() => setCityOptions([]))
      .finally(() => setLoadingCities(false));
  }, [formData.districtId, pincodeCities]);

  // Prefill user profile & default saved address
  useEffect(() => {
    if (!user) return;
    const splitUser = splitName(user.name || "");
    setFormData((prev) => ({
      ...prev,
      email: user.email || prev.email,
      firstName: prev.firstName || splitUser.firstName,
      lastName: prev.lastName || splitUser.lastName,
      phone: prev.phone || user.phone || "",
    }));

    fetch("/api/account/addresses")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.addresses) || data.addresses.length === 0) return;
        const def = data.addresses.find((a: any) => a.isDefault) || data.addresses[0];
        if (!def) return;

        const splitDef = splitName(def.fullName || user.name || "");
        const st = String(def.state || "").trim();
        const dt = String(def.district || "").trim();
        const ct = String(def.city || "").trim();

        setFormData((prev) => ({
          ...prev,
          firstName: prev.firstName || splitDef.firstName,
          lastName: prev.lastName || splitDef.lastName,
          phone: prev.phone || def.phone || user.phone || "",
          addressLine1: prev.addressLine1 || def.addressLine1 || "",
          addressLine2: prev.addressLine2 || def.addressLine2 || "",
          stateName: prev.stateName || st,
          districtName: prev.districtName || dt,
          cityName: prev.cityName || ct,
          postalCode: prev.postalCode || def.postalCode || "",
        }));

        setSavedDefaultFingerprint(
          `${def.fullName}|${def.phone}|${def.addressLine1}|${def.addressLine2 || ""}|${ct}|${dt}|${st}|${def.postalCode}`
        );
      })
      .catch(() => {});
  }, [user]);

  // Auto-lookup State/District/Cities when 6-digit PIN code is entered
  const lastLookupPinRef = useRef<string>("");
  useEffect(() => {
    const cleanPin = formData.postalCode.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      lastLookupPinRef.current = "";
      setPincodeCities([]);
      setPincodeLookupStatus({
        loading: false,
        error: cleanPin.length === 6 ? "Please enter a valid 6-digit Indian PIN code." : null,
        hint: null,
      });
      return;
    }

    if (lastLookupPinRef.current === cleanPin) return;
    lastLookupPinRef.current = cleanPin;

    let cancelled = false;
    setPincodeLookupStatus({ loading: true, error: null, hint: null });

    fetch(`/api/locations/pincode?code=${encodeURIComponent(cleanPin)}`)
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok || !data?.success) {
          setPincodeCities([]);
          setPincodeLookupStatus({
            loading: false,
            error: data?.message || `PIN code ${cleanPin} not found.`,
            hint: null,
          });
          return;
        }

        const matchedCities: LocationOption[] = Array.isArray(data.cities)
          ? data.cities.map((c: any) => ({
              id: c.id,
              name: c.name,
              meta: "PIN match",
            }))
          : [];
        setPincodeCities(matchedCities);

        setFormData((prev) => {
          const nextStateId = data.state?.id || prev.stateId;
          const nextStateName = data.state?.name || prev.stateName;
          const nextDistrictId = data.district?.id || prev.districtId;
          const nextDistrictName = data.district?.name || prev.districtName;
          const cityMatchesPin = matchedCities.some(
            (c) =>
              c.name.toLowerCase() === prev.cityName.trim().toLowerCase() ||
              c.id === prev.cityId
          );
          const nextCity =
            cityMatchesPin && prev.cityName
              ? { id: prev.cityId, name: prev.cityName }
              : data.city
                ? { id: data.city.id, name: data.city.name }
                : matchedCities[0]
                  ? { id: matchedCities[0].id, name: matchedCities[0].name }
                  : { id: "", name: "" };

          return {
            ...prev,
            stateId: nextStateId,
            stateName: nextStateName,
            districtId: nextDistrictId,
            districtName: nextDistrictName,
            cityId: nextCity.id,
            cityName: nextCity.name,
          };
        });

        setPincodeLookupStatus({
          loading: false,
          error: null,
          hint: `${data.district?.name}, ${data.state?.name} (${matchedCities.length} matching area${matchedCities.length === 1 ? "" : "s"})`,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setPincodeLookupStatus({ loading: false, error: null, hint: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [formData.postalCode]);

  const hasValidPin = /^[1-9][0-9]{5}$/.test(formData.postalCode.trim());
  const hasCompleteLocation = Boolean(resolvedState && resolvedDistrict && resolvedCity && hasValidPin);

  // Live shipping quote recalculation when location + PIN resolve
  useEffect(() => {
    const cleanPin = formData.postalCode.trim();
    if (!hasCompleteLocation) {
      setShippingQuote((prev) => ({
        ...prev,
        loading: false,
        ok: true,
        serviceable: true,
        code: undefined,
        message: undefined,
        shippingFee: null,
      }));
      return;
    }

    let cancelled = false;
    setShippingQuote((prev) => ({ ...prev, loading: true }));

    fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        state: resolvedState,
        district: resolvedDistrict,
        city: resolvedCity,
        pincode: cleanPin,
        subtotal,
        shippingMethod: formData.shippingMethod === "express" ? "express" : "standard",
        couponFreeShipping: Boolean(
          appliedCoupon?.freeShipping || appliedCoupon?.discountType === "FREE_SHIPPING"
        ),
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setShippingQuote({
          loading: false,
          ok: Boolean(data.ok),
          serviceable: Boolean(data.serviceable),
          code: data.code,
          message: data.message,
          ruleSource: data.ruleSource,
          baseShippingCharge: data.baseShippingCharge,
          freeShippingMinOrder: data.freeShippingMinOrder ?? null,
          freeShippingApplied: Boolean(data.freeShippingApplied),
          shippingFee: typeof data.shippingFee === "number" ? data.shippingFee : null,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setShippingQuote((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    hasCompleteLocation,
    formData.postalCode,
    resolvedState,
    resolvedDistrict,
    resolvedCity,
    subtotal,
    formData.shippingMethod,
    appliedCoupon,
  ]);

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
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "phone") {
      setOtpVerified(false);
      setOtpSent(false);
      setOtpMessage(null);
    }
  };

  const handleApplyCoupon = async () => {
    setCouponFeedback(null);
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponFeedback({ type: "error", text: "Please enter a coupon code." });
      return;
    }
    setCouponLoading(true);
    const res = await applyCoupon(code);
    setCouponLoading(false);
    setCouponFeedback({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    if (res.success) setCouponInput("");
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

  const hasResolvedShipping = hasCompleteLocation && shippingQuote.shippingFee !== null;
  const effectiveShipping = hasResolvedShipping
    ? shippingQuote.shippingFee ?? 0
    : hasCompleteLocation
      ? shippingFee
      : null;
  const finalTotal = Math.max(0, subtotal - discount + (effectiveShipping ?? 0));
  const totalBagCount = items.reduce((s, i) => s + i.quantity, 0);

  const isLocationBlocked =
    Boolean(formData.postalCode.trim()) &&
    (!hasValidPin ||
      (!shippingQuote.loading && (!shippingQuote.ok || !shippingQuote.serviceable)));

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMessage("");

    if (!resolvedFullName || !formData.phone.trim() || !formData.email.trim()) {
      setErrorMessage("Please enter your first name, mobile number, and email address.");
      return;
    }
    if (!user && policy.GUEST_CHECKOUT && !otpVerified) {
      setErrorMessage("Please verify your mobile number via OTP to continue as guest.");
      return;
    }
    if (!formData.addressLine1.trim()) {
      setErrorMessage("Please enter your delivery address.");
      return;
    }
    if (!resolvedState || !resolvedDistrict || !resolvedCity || !hasValidPin) {
      setErrorMessage("Please select your State, District, City, and enter a valid 6-digit PIN code.");
      return;
    }
    if (!shippingQuote.ok || !shippingQuote.serviceable) {
      setErrorMessage(
        shippingQuote.message || "Delivery is unavailable for this location or PIN code."
      );
      return;
    }
    if (!billingSameAsShipping && (!billingAddress.addressLine1.trim() || !billingAddress.city.trim() || !billingAddress.postalCode.trim())) {
      setErrorMessage("Please complete the billing address fields or select Same as shipping address.");
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    if (user && saveDetails) {
      const fp = `${resolvedFullName}|${formData.phone.trim()}|${formData.addressLine1.trim()}|${formData.addressLine2.trim()}|${resolvedCity}|${resolvedDistrict}|${resolvedState}|${formData.postalCode.trim()}`;
      if (fp !== savedDefaultFingerprint) {
        fetch("/api/account/addresses", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
          },
          body: JSON.stringify({
            fullName: resolvedFullName,
            phone: formData.phone.trim(),
            addressLine1: formData.addressLine1.trim(),
            addressLine2: formData.addressLine2.trim() || undefined,
            district: resolvedDistrict,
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
      fullName: resolvedFullName,
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      addressLine1: formData.addressLine1.trim(),
      addressLine2: formData.addressLine2.trim() || undefined,
      district: resolvedDistrict,
      city: resolvedCity,
      state: resolvedState,
      postalCode: formData.postalCode.trim(),
      country: formData.country || "India",
      shippingMethod: formData.shippingMethod,
    };

    const noteParts: string[] = [];
    if (formData.company.trim()) noteParts.push(`Company: ${formData.company.trim()}`);
    noteParts.push(`Marketing opt-in: ${marketingOptIn ? "Yes" : "No"}`);
    if (!billingSameAsShipping) {
      noteParts.push(
        `Billing: ${billingAddress.fullName || resolvedFullName}, ${billingAddress.addressLine1}, ${billingAddress.city}, ${billingAddress.state} ${billingAddress.postalCode}`
      );
    }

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
          marketingOptIn,
          shippingAddress: addressPayload,
          paymentMethod: formData.paymentMethod,
          couponCode: appliedCoupon?.code,
          notes: noteParts.join(" | "),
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
      <div className="d19-checkout-theme min-h-[60vh] bg-white flex items-center justify-center text-neutral-700 text-sm">
        Preparing checkout...
      </div>
    );
  }

  if (mustLoginToCheckout) {
    return (
      <div className="d19-checkout-theme min-h-[70vh] bg-white flex items-center justify-center px-4 py-12 text-neutral-900">
        <div className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl p-7 text-center space-y-5 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-amber-400/15 border border-amber-400 flex items-center justify-center mx-auto text-amber-600">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Sign in to complete checkout
            </h1>
            <p className="text-sm text-neutral-600">
              Your bag ({totalBagCount} items · {formatCurrency(subtotal)}) is safely preserved.
            </p>
          </div>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => openAuthModal("checkout", { returnUrl: "/checkout" })}
              className="w-full h-11 rounded-md bg-amber-400 hover:bg-amber-300 text-black font-semibold text-sm transition-colors"
            >
              Sign in or create account
            </button>
            <Link
              href="/cart"
              className="inline-flex h-10 items-center justify-center text-sm text-neutral-600 hover:text-neutral-900"
            >
              Return to bag
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="d19-checkout-theme min-h-screen bg-white text-neutral-900">
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12">
        {/* Left Column: Checkout Form (White background) */}
        <div className="lg:col-span-7 px-4 sm:px-8 lg:pr-12 py-8 sm:py-10 bg-white">
          <form onSubmit={handlePayNow} className="space-y-7 max-w-xl mx-auto lg:mx-0">
            {/* Account / Contact Header */}
            <div className="space-y-3 border-b border-neutral-200 pb-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-lg font-extrabold tracking-tight text-neutral-950">
                  DISTRICT19
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Secure checkout</span>
                </span>
              </div>

              {user ? (
                <div className="text-xs text-neutral-600">
                  Signed in as <strong className="text-neutral-900">{user.email}</strong>
                </div>
              ) : (
                <div>
                  <label htmlFor="checkout-email" className={lightLabelClass}>
                    Email
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className={lightInputClass}
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-2.5 text-xs text-neutral-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="w-4 h-4 rounded border-neutral-300 accent-neutral-900"
                />
                <span>Email me with news and offers</span>
              </label>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Delivery Section */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold text-neutral-950">Delivery</h2>

              <div>
                <label htmlFor="checkout-country" className={lightLabelClass}>
                  Country/Region
                </label>
                <select
                  id="checkout-country"
                  name="country"
                  value={formData.country}
                  onChange={handleChange}
                  className={lightInputClass}
                >
                  <option value="India">India</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="checkout-first-name" className={lightLabelClass}>
                    First name
                  </label>
                  <input
                    id="checkout-first-name"
                    name="firstName"
                    placeholder="First name"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                    className={lightInputClass}
                  />
                </div>
                <div>
                  <label htmlFor="checkout-last-name" className={lightLabelClass}>
                    Last name
                  </label>
                  <input
                    id="checkout-last-name"
                    name="lastName"
                    placeholder="Last name"
                    value={formData.lastName}
                    onChange={handleChange}
                    className={lightInputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-company" className={lightLabelClass}>
                  Company (optional)
                </label>
                <input
                  id="checkout-company"
                  name="company"
                  placeholder="Company"
                  value={formData.company}
                  onChange={handleChange}
                  className={lightInputClass}
                />
              </div>

              <div>
                <label htmlFor="checkout-address1" className={lightLabelClass}>
                  Address
                </label>
                <input
                  id="checkout-address1"
                  name="addressLine1"
                  placeholder="House / Building No., Street Name"
                  value={formData.addressLine1}
                  onChange={handleChange}
                  required
                  className={lightInputClass}
                />
              </div>

              <div>
                <label htmlFor="checkout-address2" className={lightLabelClass}>
                  Apartment, suite, etc. (optional)
                </label>
                <input
                  id="checkout-address2"
                  name="addressLine2"
                  placeholder="Apartment, floor, landmark"
                  value={formData.addressLine2}
                  onChange={handleChange}
                  className={lightInputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SearchableLocationSelect
                  id="checkout-state"
                  label="State or union territory"
                  placeholder="Select state or UT"
                  options={stateOptions}
                  value={formData.stateId || formData.stateName}
                  loading={loadingStates}
                  required
                  theme="light"
                  onChange={(opt) => {
                    setFormData((prev) => ({
                      ...prev,
                      stateId: opt?.id || "",
                      stateName: opt?.name || "",
                      districtId: "",
                      districtName: "",
                      cityId: "",
                      cityName: "",
                    }));
                  }}
                />

                <SearchableLocationSelect
                  id="checkout-district"
                  label="District"
                  placeholder={formData.stateName ? "Select district" : "Select state first"}
                  options={districtOptions}
                  value={formData.districtId || formData.districtName}
                  disabled={!formData.stateName}
                  loading={loadingDistricts}
                  required
                  theme="light"
                  onChange={(opt) => {
                    setFormData((prev) => ({
                      ...prev,
                      districtId: opt?.id || "",
                      districtName: opt?.name || "",
                      cityId: "",
                      cityName: "",
                    }));
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SearchableLocationSelect
                  id="checkout-city"
                  label="City"
                  placeholder={formData.districtName ? "Select city" : "Select district first"}
                  options={cityOptions}
                  value={formData.cityId || formData.cityName}
                  disabled={!formData.districtName && cityOptions.length === 0}
                  loading={loadingCities}
                  required
                  theme="light"
                  onChange={(opt) => {
                    setFormData((prev) => ({
                      ...prev,
                      cityId: opt?.id || "",
                      cityName: opt?.name || "",
                    }));
                  }}
                />

                <div>
                  <label htmlFor="checkout-pincode" className={lightLabelClass}>
                    PIN code
                  </label>
                  <input
                    id="checkout-pincode"
                    name="postalCode"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit PIN code"
                    value={formData.postalCode}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setFormData((prev) => ({ ...prev, postalCode: digits }));
                    }}
                    required
                    className={lightInputClass}
                  />
                  {pincodeLookupStatus.loading && (
                    <p className="text-xs text-neutral-500 mt-1">Checking PIN code...</p>
                  )}
                  {pincodeLookupStatus.error && (
                    <p className="text-xs text-red-600 mt-1">{pincodeLookupStatus.error}</p>
                  )}
                  {!pincodeLookupStatus.error && pincodeLookupStatus.hint && (
                    <p className="text-xs text-emerald-700 mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>{pincodeLookupStatus.hint}</span>
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="checkout-phone" className={lightLabelClass}>
                  Phone
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  name="phone"
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  className={lightInputClass}
                />
              </div>

              {!user && policy.GUEST_CHECKOUT && (
                <div className="p-4 rounded-lg border border-neutral-200 bg-neutral-50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800">
                      <Smartphone className="w-4 h-4 text-amber-600" />
                      <span>Verify mobile via OTP for guest checkout</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAuthModal("checkout", { returnUrl: "/checkout" })}
                      className="text-xs text-neutral-700 hover:text-neutral-950 underline"
                    >
                      Sign in instead
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={otpCooldown > 0 || otpVerified || otpSending}
                      onClick={handleSendGuestOtp}
                      className="h-9 px-3 rounded-md border border-neutral-300 bg-white text-xs font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
                    >
                      {otpVerified
                        ? "Verified"
                        : otpCooldown > 0
                          ? `Resend in ${otpCooldown}s`
                          : otpSent
                            ? "Resend OTP"
                            : "Send OTP"}
                    </button>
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
                          className="h-9 w-32 rounded-md border border-neutral-300 bg-white px-2.5 text-xs text-neutral-900"
                        />
                        <button
                          type="button"
                          disabled={otpVerifying}
                          onClick={handleVerifyGuestOtp}
                          className="h-9 px-3 rounded-md bg-neutral-900 text-white text-xs font-medium hover:bg-black"
                        >
                          {otpVerifying ? "Verifying..." : "Verify"}
                        </button>
                      </>
                    )}
                  </div>
                  {otpMessage && (
                    <p
                      className={`text-xs ${
                        otpMessage.type === "success"
                          ? "text-emerald-700"
                          : otpMessage.type === "error"
                            ? "text-red-600"
                            : "text-neutral-600"
                      }`}
                    >
                      {otpMessage.text}
                    </p>
                  )}
                  {devOtpHint && !otpVerified && (
                    <p className="text-xs text-amber-700" data-testid="dev-otp-hint">
                      Dev OTP: <strong>{devOtpHint}</strong>
                    </p>
                  )}
                </div>
              )}

              {user && (
                <label className="inline-flex items-center gap-2.5 text-xs text-neutral-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={saveDetails}
                    onChange={(e) => setSaveDetails(e.target.checked)}
                    className="w-4 h-4 rounded border-neutral-300 accent-neutral-900"
                  />
                  <span>Save this address for future orders</span>
                </label>
              )}
            </section>

            {/* Shipping Method Section */}
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-neutral-950">Shipping method</h2>
              {!hasCompleteLocation ? (
                <div className="p-4 rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-600">
                  Enter shipping address
                </div>
              ) : shippingQuote.loading ? (
                <div className="p-4 rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-600 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Calculating delivery charge...</span>
                </div>
              ) : !shippingQuote.ok || !shippingQuote.serviceable ? (
                <div
                  role="alert"
                  className="p-4 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 flex items-start gap-2.5"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Location not serviceable</div>
                    <div>{shippingQuote.message}</div>
                  </div>
                </div>
              ) : (
                <label className="flex items-center justify-between p-4 rounded-lg border border-neutral-900 bg-neutral-50 cursor-pointer">
                  <span className="flex items-center gap-3 text-sm font-medium text-neutral-900">
                    <input
                      type="radio"
                      name="shippingMethod"
                      value="standard"
                      checked
                      readOnly
                      className="accent-neutral-900"
                    />
                    <span>Deliver all items in one package</span>
                  </span>
                  <span className="text-sm font-semibold text-neutral-900 tabular-nums">
                    {effectiveShipping === 0 ? "FREE" : formatCurrency(effectiveShipping ?? 0)}
                  </span>
                </label>
              )}
            </section>

            {/* Payment + Coupon Section */}
            <section className="space-y-3">
              <div>
                <h2 className="text-base font-semibold text-neutral-950">Payment</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  All transactions are secure and encrypted.
                </p>
              </div>

              <div className="rounded-lg border border-neutral-900 overflow-hidden">
                <div className="p-4 bg-neutral-50 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200">
                  <span className="flex items-center gap-2.5 text-sm font-medium text-neutral-900">
                    <input
                      type="radio"
                      checked
                      readOnly
                      className="accent-neutral-900"
                    />
                    <span>Cashfree Secure (UPI, cards)</span>
                  </span>
                  <span className="text-xs text-neutral-500">
                    UPI · Visa · Mastercard · RuPay
                  </span>
                </div>

                {/* Preferred Payment Method Selector */}
                <div className="p-4 bg-white border-b border-neutral-200 grid grid-cols-3 gap-2">
                  {[
                    { id: "UPI", label: "UPI / QR" },
                    { id: "CARD", label: "Debit / Credit Card" },
                    { id: "NETBANKING", label: "Net Banking" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, paymentMethod: m.id }))}
                      className={`py-2 px-3 rounded-full border text-xs font-medium transition-colors ${
                        formData.paymentMethod === m.id
                          ? "border-neutral-900 bg-neutral-900 text-white"
                          : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Have a coupon? Box inside Payment section */}
                <div className="p-4 bg-white space-y-2.5">
                  <label htmlFor="checkout-coupon" className="block text-xs font-semibold text-neutral-800">
                    Have a coupon?
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="checkout-coupon"
                      type="text"
                      placeholder="Coupon code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleApplyCoupon();
                        }
                      }}
                      className={`${lightInputClass} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={couponLoading}
                      className="h-11 px-5 rounded-full bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {couponLoading ? "Applying..." : "Apply"}
                    </button>
                  </div>

                  {appliedCoupon && (
                    <div className="flex items-center justify-between px-3.5 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Tag className="w-3.5 h-3.5" />
                        <span>
                          {appliedCoupon.code} applied (
                          {discount > 0
                            ? `-${formatCurrency(discount)}`
                            : "Free shipping"}
                          )
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          removeCoupon();
                          setCouponFeedback(null);
                        }}
                        className="inline-flex items-center gap-1 text-emerald-800 hover:text-emerald-950 font-medium underline"
                      >
                        <X className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}

                  {couponFeedback && (
                    <p
                      className={`text-xs flex items-center gap-1.5 ${
                        couponFeedback.type === "error" ? "text-red-600" : "text-emerald-700"
                      }`}
                    >
                      {couponFeedback.type === "success" && (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{couponFeedback.text}</span>
                    </p>
                  )}

                  <p className="text-xs text-neutral-500">
                    Discount shows in your order summary.
                  </p>
                </div>
              </div>
            </section>

            {/* Billing Address Section */}
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-neutral-950">Billing address</h2>
              <div className="rounded-2xl border border-neutral-300 overflow-hidden divide-y divide-neutral-200">
                <label className="flex items-center gap-3 p-4 cursor-pointer bg-white hover:bg-neutral-50">
                  <input
                    type="radio"
                    name="billingOption"
                    checked={billingSameAsShipping}
                    onChange={() => setBillingSameAsShipping(true)}
                    className="accent-neutral-900"
                  />
                  <span className="text-sm text-neutral-900">Same as shipping address</span>
                </label>

                <label className="flex items-center gap-3 p-4 cursor-pointer bg-white hover:bg-neutral-50">
                  <input
                    type="radio"
                    name="billingOption"
                    checked={!billingSameAsShipping}
                    onChange={() => setBillingSameAsShipping(false)}
                    className="accent-neutral-900"
                  />
                  <span className="text-sm text-neutral-900">Use a different billing address</span>
                </label>
              </div>

              {!billingSameAsShipping && (
                <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50 space-y-3">
                  <input
                    type="text"
                    placeholder="Billing full name"
                    value={billingAddress.fullName}
                    onChange={(e) =>
                      setBillingAddress((prev) => ({ ...prev, fullName: e.target.value }))
                    }
                    className={lightInputClass}
                  />
                  <input
                    type="text"
                    placeholder="Billing street address"
                    value={billingAddress.addressLine1}
                    onChange={(e) =>
                      setBillingAddress((prev) => ({ ...prev, addressLine1: e.target.value }))
                    }
                    className={lightInputClass}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="City"
                      value={billingAddress.city}
                      onChange={(e) =>
                        setBillingAddress((prev) => ({ ...prev, city: e.target.value }))
                      }
                      className={lightInputClass}
                    />
                    <input
                      type="text"
                      placeholder="State"
                      value={billingAddress.state}
                      onChange={(e) =>
                        setBillingAddress((prev) => ({ ...prev, state: e.target.value }))
                      }
                      className={lightInputClass}
                    />
                    <input
                      type="text"
                      placeholder="PIN code"
                      maxLength={6}
                      value={billingAddress.postalCode}
                      onChange={(e) =>
                        setBillingAddress((prev) => ({
                          ...prev,
                          postalCode: e.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                      className={lightInputClass}
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Primary CTA: Pay now */}
            <button
              type="submit"
              disabled={isSubmitting || isLocationBlocked || shippingQuote.loading}
              className="w-full h-12 rounded-full bg-[#18181B] hover:bg-black text-white font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <span>Pay now</span>
              )}
            </button>
          </form>
        </div>

        {/* Right Column: Sticky Order Summary (#F5F5F5) */}
        <aside className="lg:col-span-5 bg-[#F5F5F5] border-t lg:border-t-0 lg:border-l border-neutral-200 px-4 sm:px-8 lg:pl-10 py-8 sm:py-10">
          <div className="lg:sticky lg:top-24 space-y-6 max-w-md mx-auto lg:mx-0">
            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {items.map((it) => (
                <div key={it.id} className="flex items-start gap-3.5">
                  <div className="relative w-14 h-16 rounded-xl bg-white border border-neutral-200 overflow-hidden shrink-0">
                    <Image
                      src={it.imageUrl || "/images/tee-boxy/front.webp"}
                      alt={it.name}
                      fill
                      className="object-cover"
                      sizes="56px"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-neutral-900 truncate">
                      {it.name}
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      Size {it.size} · Qty {it.quantity}
                      {it.color ? ` · ${it.color}` : ""}
                      {it.gsm || it.customDesign?.gsm
                        ? ` · ${it.gsm || it.customDesign?.gsm} GSM`
                        : ""}
                    </div>
                  </div>
                  <div className="text-sm font-medium text-neutral-900 tabular-nums">
                    {formatCurrency(it.price * it.quantity)}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-neutral-200 space-y-2.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-medium text-neutral-900 tabular-nums">
                  {formatCurrency(subtotal)}
                </span>
              </div>

              <div className="flex justify-between text-neutral-600">
                <span>
                  Coupon discount{appliedCoupon ? ` (${appliedCoupon.code})` : ""}
                </span>
                <span className="tabular-nums text-neutral-700">
                  {discount > 0 ? `-${formatCurrency(discount)}` : "Not applied"}
                </span>
              </div>

              <div className="flex justify-between text-neutral-600">
                <span>Shipping</span>
                <span className="tabular-nums text-neutral-900">
                  {!hasCompleteLocation
                    ? "Enter shipping address"
                    : shippingQuote.loading
                      ? "Calculating..."
                      : !shippingQuote.ok || !shippingQuote.serviceable
                        ? "Unavailable"
                        : effectiveShipping === 0
                          ? "FREE"
                          : formatCurrency(effectiveShipping ?? 0)}
                </span>
              </div>

              <div className="pt-3 border-t border-neutral-200 flex items-baseline justify-between">
                <span className="text-base font-bold text-neutral-950">Total</span>
                <span className="text-lg font-bold text-neutral-950 tabular-nums">
                  {formatCurrency(finalTotal)}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href="/cart"
                className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline"
              >
                Edit bag ({totalBagCount})
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
