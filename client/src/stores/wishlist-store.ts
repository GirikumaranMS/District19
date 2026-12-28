import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "@/types/domain";

interface WishlistState {
  items: Product[];
  toggle: (product: Product) => boolean;
  has: (productId: string) => boolean;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (product) => {
        const exists = get().items.some((p) => p.id === product.id);
        set({
          items: exists
            ? get().items.filter((p) => p.id !== product.id)
            : [product, ...get().items],
        });
        return !exists;
      },
      has: (productId) => get().items.some((p) => p.id === productId),
    }),
    { name: "d19_v2_wishlist" }
  )
);
