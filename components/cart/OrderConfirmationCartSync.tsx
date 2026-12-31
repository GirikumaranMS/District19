"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/lib/store/cart-context";

export function OrderConfirmationCartSync({ shouldClear }: { shouldClear: boolean }) {
  const { clearCart, removeCoupon } = useCart();
  const syncedRef = useRef(false);

  useEffect(() => {
    if (!shouldClear || syncedRef.current) return;
    syncedRef.current = true;
    removeCoupon();
    void clearCart();
  }, [shouldClear, clearCart, removeCoupon]);

  return null;
}
