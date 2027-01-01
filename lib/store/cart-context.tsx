"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import siteConfig from "@/config/site";
import type { CustomPrintPayload } from "@/lib/customizer/design-schema";
import { useAuth } from "@/lib/store/auth-context";
import {
  hasPendingCartMerge,
  markPendingCartMerge,
} from "@/lib/store/intent-storage";
import { trackStoreEvent } from "@/lib/analytics/client";

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  color: string;
  size: string;
  gsm?: number;
  imageUrl: string;
  quantity: number;
  stock?: number;
  isCustom?: boolean;
  priceSnapshot?: {
    basePrice?: number;
    gsm?: number;
    weightLabel?: string;
    weightDelta?: number;
    weightSurcharge?: number;
    customColorSurcharge?: number;
    isCustomColor?: boolean;
    colorHex?: string;
    placements?: Array<{ key: string; label: string; price: number }>;
    unitPrice?: number;
  };
  customDesign?: {
    designId?: string;
    garmentName?: string;
    garmentSlug?: string;
    gsm?: number;
    colorName?: string;
    colorHex?: string;
    isCustomColor?: boolean;
    placement?: string;
    technique?: string;
    customText?: string;
    fontFamily?: string;
    textColor?: string;
    logoUrl?: string;
    previewUrl?: string;
    backPreviewUrl?: string;
    side?: "front" | "back" | "both";
    prints?: CustomPrintPayload[];
  };
}

export interface AppliedCoupon {
  code: string;
  discountType: "PERCENTAGE" | "FIXED" | "FREE_SHIPPING";
  discountValue: number;
  discountAmount: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  freeShipping?: boolean;
  description?: string;
}

interface CartContextType {
  items: CartItem[];
  isOpen: boolean;
  isSyncing: boolean;
  mergeFailed: boolean;
  retryMerge: () => Promise<void>;
  openCart: (skipAuthGate?: boolean) => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "id">) => Promise<boolean>;
  removeItem: (id: string) => Promise<void>;
  updateQuantity: (id: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  totalQuantity: number;
  freeShippingThreshold: number;
  amountNeededForFreeShipping: number;
  appliedCoupon: AppliedCoupon | null;
  applyCoupon: (code: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const LOCAL_CART_KEY = "d19_cart";
const LOCAL_COUPON_KEY = "d19_coupon";
const STANDARD_SHIPPING_FEE = siteConfig.shipping.flatShippingFee;

function readLocalCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading, policy, requireAuth, consumeIntentFor, showToast } =
    useAuth();

  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [mergeFailed, setMergeFailed] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const prevUserIdRef = useRef<string | null>(null);

  const FREE_SHIPPING_THRESHOLD = policy.FREE_SHIPPING_THRESHOLD;

  // Preserve custom preview data URLs locally by designId if server strips inline data URLs
  const applyLocalPreviews = useCallback((serverItems: CartItem[], localFallback: CartItem[]) => {
    if (localFallback.length === 0) return serverItems;
    return serverItems.map((srv) => {
      if (!srv.isCustom || (srv.imageUrl && !srv.imageUrl.startsWith("/images/logo"))) {
        return srv;
      }
      const match = localFallback.find(
        (loc) =>
          loc.isCustom &&
          loc.customDesign?.designId &&
          loc.customDesign.designId === srv.customDesign?.designId
      );
      if (!match) return srv;
      return {
        ...srv,
        imageUrl: match.imageUrl || srv.imageUrl,
        customDesign: {
          ...srv.customDesign,
          previewUrl: match.customDesign?.previewUrl,
          backPreviewUrl: match.customDesign?.backPreviewUrl,
        },
      };
    });
  }, []);

  // Load initial guest cart & coupon from localStorage
  useEffect(() => {
    try {
      setItems(readLocalCart());
      const savedCoupon = localStorage.getItem(LOCAL_COUPON_KEY);
      if (savedCoupon) {
        setAppliedCoupon(JSON.parse(savedCoupon));
      }
    } catch {
      // Ignore storage error
    }
    setIsInitialized(true);
  }, []);

  // Persist coupon locally
  useEffect(() => {
    if (!isInitialized) return;
    try {
      if (appliedCoupon) {
        localStorage.setItem(LOCAL_COUPON_KEY, JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem(LOCAL_COUPON_KEY);
      }
    } catch {
      // Ignore
    }
  }, [appliedCoupon, isInitialized]);

  // Persist guest cart in localStorage ONLY when logged out or while a merge retry is pending
  useEffect(() => {
    if (!isInitialized) return;
    if (!user || mergeFailed) {
      try {
        localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(items));
      } catch {
        // Ignore
      }
    }
  }, [items, user, mergeFailed, isInitialized]);

  const performServerSyncAndMerge = useCallback(async () => {
    if (!user) return;
    setIsSyncing(true);

    const localItems = readLocalCart();
    const shouldMerge = localItems.length > 0 || hasPendingCartMerge();

    try {
      if (shouldMerge && localItems.length > 0) {
        markPendingCartMerge(true);
        const res = await fetch("/api/cart/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: localItems.map((i) => ({
              ...i,
              imageUrl: i.imageUrl?.startsWith("data:") ? undefined : i.imageUrl,
              customDesign: i.customDesign
                ? {
                    ...i.customDesign,
                    previewUrl: undefined,
                    backPreviewUrl: undefined,
                  }
                : undefined,
            })),
          }),
        });

        if (!res.ok) {
          setMergeFailed(true);
          return;
        }

        const data = await res.json();
        if (!data?.merged) {
          setMergeFailed(true);
          return;
        }

        const mergedList = applyLocalPreviews(data.items || [], localItems);
        setItems(mergedList);
        setMergeFailed(false);
        markPendingCartMerge(false);
        try {
          localStorage.removeItem(LOCAL_CART_KEY);
        } catch {
          // Ignore
        }
      } else {
        markPendingCartMerge(false);
        setMergeFailed(false);
        try {
          localStorage.removeItem(LOCAL_CART_KEY);
        } catch {
          // Ignore
        }
        const res = await fetch("/api/cart", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setItems(data.items || []);
        }
      }

      // Resume pending post-login cart intent automatically
      const pendingAdd = consumeIntentFor("add_to_cart");
      if (pendingAdd?.cartItem) {
        const cleanItem = {
          ...pendingAdd.cartItem,
          imageUrl: pendingAdd.cartItem.imageUrl?.startsWith("data:")
            ? undefined
            : pendingAdd.cartItem.imageUrl,
          customDesign: pendingAdd.cartItem.customDesign
            ? {
                ...pendingAdd.cartItem.customDesign,
                previewUrl: undefined,
                backPreviewUrl: undefined,
              }
            : undefined,
        };
        const addRes = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ item: cleanItem }),
        });
        if (addRes.ok) {
          const addData = await addRes.json();
          setItems(addData.items || []);
          setIsOpen(true);
          showToast("Added to your bag");
        }
      } else {
        const pendingOpen = consumeIntentFor("open_cart");
        if (pendingOpen) {
          setIsOpen(true);
        }
      }
    } catch {
      if (shouldMerge) {
        setMergeFailed(true);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [user, applyLocalPreviews, consumeIntentFor, showToast]);

  // Trigger DB sync / guest merge when user logs in; reload guest state if logged out
  useEffect(() => {
    if (authLoading || !isInitialized) return;

    const currentId = user?.id || null;
    if (currentId && prevUserIdRef.current !== currentId) {
      prevUserIdRef.current = currentId;
      performServerSyncAndMerge();
    } else if (!currentId && prevUserIdRef.current !== null) {
      prevUserIdRef.current = null;
      setMergeFailed(false);
      setItems(readLocalCart());
    }
  }, [user, authLoading, isInitialized, performServerSyncAndMerge]);

  // Retry failed merge on reconnect, focus, or short backoff timer
  useEffect(() => {
    if (!user || !mergeFailed) return;
    const retry = () => {
      performServerSyncAndMerge();
    };
    const timer = window.setTimeout(retry, 5000);
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
    };
  }, [user, mergeFailed, performServerSyncAndMerge]);

  const openCart = useCallback(
    (skipAuthGate = false) => {
      if (!skipAuthGate && !requireAuth("open_cart")) {
        return;
      }
      setIsOpen(true);
    },
    [requireAuth]
  );

  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback(
    async (rawItem: Omit<CartItem, "id">): Promise<boolean> => {
      const normalizedItem: Omit<CartItem, "id"> = {
        ...rawItem,
        customDesign: rawItem.isCustom
          ? {
              ...rawItem.customDesign,
              designId:
                rawItem.customDesign?.designId ||
                `custom-${rawItem.customDesign?.garmentSlug || "tee"}-${Date.now()}`,
            }
          : rawItem.customDesign,
      };

      if (!requireAuth("add_to_cart", { cartItem: normalizedItem })) {
        return false;
      }

      if (user) {
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              item: {
                ...normalizedItem,
                imageUrl: normalizedItem.imageUrl?.startsWith("data:")
                  ? undefined
                  : normalizedItem.imageUrl,
                customDesign: normalizedItem.customDesign
                  ? {
                      ...normalizedItem.customDesign,
                      previewUrl: undefined,
                      backPreviewUrl: undefined,
                    }
                  : undefined,
              },
            }),
          });
          if (res.ok) {
            const data = await res.json();
            setItems(
              applyLocalPreviews(data.items || [], [
                { ...normalizedItem, id: normalizedItem.customDesign?.designId || "tmp" },
              ])
            );
            trackStoreEvent({
              eventType: "ADD_TO_CART",
              productId: normalizedItem.productId,
              productSlug: normalizedItem.slug,
              productName: normalizedItem.name,
              metadata: {
                color: normalizedItem.color,
                size: normalizedItem.size,
                price: normalizedItem.price,
                quantity: normalizedItem.quantity,
                isCustom: Boolean(normalizedItem.isCustom),
              },
            });
            setIsOpen(true);
            return true;
          }
          return false;
        } catch {
          return false;
        }
      }

      const customSuffix = normalizedItem.isCustom
        ? `-${normalizedItem.customDesign?.designId || Date.now()}`
        : "";
      const id = `${normalizedItem.productId}-${normalizedItem.variantId || ""}-${normalizedItem.size}-${normalizedItem.color}${customSuffix}`;

      setItems((prev) => {
        if (!normalizedItem.isCustom) {
          const existing = prev.find((i) => i.id === id);
          if (existing) {
            const cap = existing.stock ?? normalizedItem.stock ?? 50;
            return prev.map((i) =>
              i.id === id ? { ...i, quantity: Math.min(cap, i.quantity + normalizedItem.quantity) } : i
            );
          }
        }
        return [...prev, { ...normalizedItem, id }];
      });
      trackStoreEvent({
        eventType: "ADD_TO_CART",
        productId: normalizedItem.productId,
        productSlug: normalizedItem.slug,
        productName: normalizedItem.name,
        metadata: {
          color: normalizedItem.color,
          size: normalizedItem.size,
          price: normalizedItem.price,
          quantity: normalizedItem.quantity,
          isCustom: Boolean(normalizedItem.isCustom),
        },
      });
      setIsOpen(true);
      return true;
    },
    [user, requireAuth, applyLocalPreviews]
  );

  const removeItem = useCallback(
    async (id: string) => {
      setItems((prev) => prev.filter((i) => i.id !== id));
      if (user) {
        try {
          const res = await fetch(`/api/cart?itemId=${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.items)) setItems(data.items);
          }
        } catch {
          // Ignore network error
        }
      }
    },
    [user]
  );

  const updateQuantity = useCallback(
    async (id: string, quantity: number) => {
      if (quantity <= 0) {
        await removeItem(id);
        return;
      }

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const cap = item.stock ?? 50;
          return { ...item, quantity: Math.min(cap, quantity) };
        })
      );

      if (user) {
        try {
          const res = await fetch("/api/cart", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: id, quantity }),
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.items)) setItems(data.items);
          }
        } catch {
          // Ignore
        }
      }
    },
    [user, removeItem]
  );

  const clearCart = useCallback(async () => {
    setItems([]);
    setAppliedCoupon(null);
    markPendingCartMerge(false);
    try {
      localStorage.removeItem(LOCAL_CART_KEY);
    } catch {
      // Ignore
    }
    if (user) {
      try {
        await fetch("/api/cart", { method: "DELETE" });
      } catch {
        // Ignore
      }
    }
  }, [user]);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

  let discount = 0;
  let couponFreeShipping = false;
  const couponMeetsMin =
    !appliedCoupon?.minOrderAmount || subtotal >= appliedCoupon.minOrderAmount;

  if (appliedCoupon && couponMeetsMin) {
    if (appliedCoupon.discountType === "FREE_SHIPPING" || appliedCoupon.freeShipping) {
      couponFreeShipping = true;
      discount = 0;
    } else if (appliedCoupon.discountType === "PERCENTAGE") {
      discount = Math.round((subtotal * appliedCoupon.discountValue) / 100);
      if (appliedCoupon.maxDiscountAmount) {
        discount = Math.min(discount, appliedCoupon.maxDiscountAmount);
      }
    } else {
      discount = appliedCoupon.discountValue;
    }
    discount = Math.min(discount, subtotal);
  }

  useEffect(() => {
    if (appliedCoupon?.minOrderAmount && subtotal < appliedCoupon.minOrderAmount) {
      setAppliedCoupon(null);
    }
  }, [appliedCoupon, subtotal]);

  const shippingFee =
    subtotal === 0 || couponFreeShipping || subtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;
  const total = Math.max(0, subtotal - discount + shippingFee);
  const amountNeededForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  const applyCoupon = async (code: string): Promise<{ success: boolean; message: string }> => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, message: "Please enter a coupon code" };
    }

    try {
      const res = await fetch(
        `/api/coupons/validate?code=${encodeURIComponent(cleanCode)}&subtotal=${subtotal}`
      );
      const data = await res.json();

      if (res.ok && data.valid) {
        setAppliedCoupon({
          code: data.coupon.code,
          discountType: data.coupon.discountType,
          discountValue: data.coupon.discountValue,
          discountAmount: data.discountAmount,
          maxDiscountAmount: data.coupon.maxDiscountAmount ?? null,
          minOrderAmount: data.coupon.minOrderAmount ?? null,
          freeShipping: Boolean(data.freeShipping || data.coupon.discountType === "FREE_SHIPPING"),
          description: data.coupon.description,
        });
        return { success: true, message: `Coupon '${cleanCode}' applied successfully!` };
      }
      return { success: false, message: data.message || "Invalid or expired coupon" };
    } catch {
      return { success: false, message: "Unable to validate coupon right now. Please try again." };
    }
  };

  const removeCoupon = () => setAppliedCoupon(null);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        isSyncing,
        mergeFailed,
        retryMerge: performServerSyncAndMerge,
        openCart,
        closeCart,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        subtotal,
        discount,
        shippingFee,
        total,
        totalQuantity,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        amountNeededForFreeShipping,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
