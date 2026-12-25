import type { ProtectedAction } from "@/config/auth-policy";
import type { CustomPrintPayload } from "@/lib/customizer/design-schema";

const PENDING_INTENT_KEY = "d19_pending_intent";
const RETURN_URL_KEY = "d19_return_url";
const PENDING_CART_MERGE_KEY = "d19_pending_cart_merge";
const PENDING_WISHLIST_MERGE_KEY = "d19_pending_wishlist_merge";

export interface PendingAddToCartPayload {
  productId: string;
  variantId?: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  color: string;
  size: string;
  imageUrl: string;
  quantity: number;
  stock?: number;
  isCustom?: boolean;
  customDesign?: {
    garmentName?: string;
    garmentSlug?: string;
    gsm?: number;
    colorHex?: string;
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

export interface PendingWishlistPayload {
  productId: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  imageUrl: string;
  category?: string;
  isNew?: boolean;
  isBestSeller?: boolean;
}

export interface PendingIntent {
  action: ProtectedAction;
  createdAt: number;
  returnUrl?: string;
  scrollY?: number;
  cartItem?: PendingAddToCartPayload;
  wishlistItem?: PendingWishlistPayload;
  draftKey?: string;
}

export interface ReturnLocation {
  url: string;
  scrollY: number;
}

export function savePendingIntent(intent: PendingIntent): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_INTENT_KEY, JSON.stringify(intent));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadPendingIntent(): PendingIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingIntent;
    // Expire intents older than 30 minutes
    if (Date.now() - (parsed.createdAt || 0) > 30 * 60 * 1000) {
      sessionStorage.removeItem(PENDING_INTENT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingIntent(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(PENDING_INTENT_KEY);
  } catch {
    // Ignore
  }
}

export function saveReturnUrl(url: string, scrollY = 0): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(RETURN_URL_KEY, JSON.stringify({ url, scrollY }));
  } catch {
    // Ignore
  }
}

export function consumeReturnUrl(): ReturnLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(RETURN_URL_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(RETURN_URL_KEY);
    const parsed = JSON.parse(raw) as ReturnLocation;
    if (!parsed.url || !parsed.url.startsWith("/")) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function markPendingCartMerge(hasPending: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (hasPending) {
      localStorage.setItem(PENDING_CART_MERGE_KEY, "1");
    } else {
      localStorage.removeItem(PENDING_CART_MERGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function hasPendingCartMerge(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(PENDING_CART_MERGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markPendingWishlistMerge(hasPending: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (hasPending) {
      localStorage.setItem(PENDING_WISHLIST_MERGE_KEY, "1");
    } else {
      localStorage.removeItem(PENDING_WISHLIST_MERGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function hasPendingWishlistMerge(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(PENDING_WISHLIST_MERGE_KEY) === "1";
  } catch {
    return false;
  }
}
