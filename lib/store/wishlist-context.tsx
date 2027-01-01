"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/store/auth-context";
import {
  hasPendingWishlistMerge,
  markPendingWishlistMerge,
} from "@/lib/store/intent-storage";
import { trackStoreEvent } from "@/lib/analytics/client";

export interface WishlistItem {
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

interface WishlistContextType {
  items: WishlistItem[];
  isInitialized: boolean;
  hasSyncedServer: boolean;
  toggleWishlist: (item: WishlistItem) => Promise<boolean>;
  removeFromWishlist: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  wishlistCount: number;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);
const LOCAL_WISHLIST_KEY = "d19_wishlist";

function readLocalWishlist(): WishlistItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading, requireAuth, consumeIntentFor, showToast } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [hasSyncedServer, setHasSyncedServer] = useState(false);
  const [mergeFailed, setMergeFailed] = useState(false);
  const prevUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    setItems(readLocalWishlist());
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    if (!isInitialized) return;
    if (!user || mergeFailed) {
      try {
        localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(items));
      } catch {
        // Ignore
      }
    }
  }, [items, user, mergeFailed, isInitialized]);

  const performServerSyncAndMerge = useCallback(async () => {
    if (!user) return;
    const localItems = readLocalWishlist();
    const shouldMerge = localItems.length > 0 || hasPendingWishlistMerge();

    try {
      if (shouldMerge && localItems.length > 0) {
        markPendingWishlistMerge(true);
        const res = await fetch("/api/wishlist/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productIds: localItems.map((i) => i.productId) }),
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
        setItems(data.items || []);
        setMergeFailed(false);
        markPendingWishlistMerge(false);
        try {
          localStorage.removeItem(LOCAL_WISHLIST_KEY);
        } catch {
          // Ignore
        }
      } else {
        markPendingWishlistMerge(false);
        setMergeFailed(false);
        const res = await fetch("/api/wishlist", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setItems(data.items || []);
        }
      }
      setHasSyncedServer(true);

      // Resume pending post-login wishlist action automatically
      const pending = consumeIntentFor("wishlist");
      if (pending?.wishlistItem?.productId) {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: pending.wishlistItem.productId,
            mode: "add",
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setItems(data.items || []);
          showToast("Saved to your wishlist");
        }
      }
    } catch {
      if (shouldMerge) setMergeFailed(true);
    }
  }, [user, consumeIntentFor, showToast]);

  useEffect(() => {
    if (authLoading || !isInitialized) return;
    const currentId = user?.id || null;
    if (currentId && prevUserIdRef.current !== currentId) {
      prevUserIdRef.current = currentId;
      performServerSyncAndMerge();
    } else if (!currentId && prevUserIdRef.current !== null) {
      prevUserIdRef.current = null;
      setHasSyncedServer(false);
      setMergeFailed(false);
      setItems(readLocalWishlist());
    }
  }, [user, authLoading, isInitialized, performServerSyncAndMerge]);

  useEffect(() => {
    if (!user || !mergeFailed) return;
    const timer = window.setTimeout(performServerSyncAndMerge, 5000);
    window.addEventListener("online", performServerSyncAndMerge);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", performServerSyncAndMerge);
    };
  }, [user, mergeFailed, performServerSyncAndMerge]);

  const toggleWishlist = useCallback(
    async (item: WishlistItem): Promise<boolean> => {
      if (!requireAuth("wishlist", { wishlistItem: item })) {
        return false;
      }

      if (user) {
        try {
          const res = await fetch("/api/wishlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: item.productId, mode: "toggle" }),
          });
          if (res.ok) {
            const data = await res.json();
            const nextItems = data.items || [];
            setItems(nextItems);
            setHasSyncedServer(true);
            if (nextItems.some((i: any) => i.productId === item.productId)) {
              trackStoreEvent({
                eventType: "WISHLIST_ADD",
                productId: item.productId,
                productSlug: item.slug,
                productName: item.name,
              });
            }
            return true;
          }
        } catch {
          // Fall through optimistic update
        }
      }

      const wasPresent = items.some((i) => i.productId === item.productId);
      setItems((prev) => {
        const exists = prev.some((i) => i.productId === item.productId);
        return exists
          ? prev.filter((i) => i.productId !== item.productId)
          : [...prev, item];
      });
      if (!wasPresent) {
        trackStoreEvent({
          eventType: "WISHLIST_ADD",
          productId: item.productId,
          productSlug: item.slug,
          productName: item.name,
        });
      }
      return true;
    },
    [user, requireAuth, items]
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      setItems((prev) => prev.filter((i) => i.productId !== productId));
      if (user) {
        try {
          const res = await fetch(`/api/wishlist?productId=${encodeURIComponent(productId)}`, {
            method: "DELETE",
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
    [user]
  );

  const isInWishlist = useCallback(
    (productId: string) => items.some((i) => i.productId === productId),
    [items]
  );

  return (
    <WishlistContext.Provider
      value={{
        items,
        isInitialized,
        hasSyncedServer,
        toggleWishlist,
        removeFromWishlist,
        isInWishlist,
        wishlistCount: items.length,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return context;
}
