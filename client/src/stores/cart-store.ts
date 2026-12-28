import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ProductSize } from "@/types/domain";

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  itemType: "READY_MADE" | "CUSTOM";
  colorName: string;
  colorHex: string;
  size: ProductSize;
  quantity: number;
  unitPriceInr: number;
  imageUrl: string;
  designId?: string;
  designVersionId?: string;
  designPreviewUrl?: string;
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "id">) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (incoming) => {
        const items = get().items;
        const matchIdx = items.findIndex(
          (i) =>
            i.variantId === incoming.variantId &&
            i.itemType === incoming.itemType &&
            i.designVersionId === incoming.designVersionId
        );
        if (matchIdx >= 0 && incoming.itemType === "READY_MADE") {
          const next = [...items];
          next[matchIdx] = {
            ...next[matchIdx],
            quantity: Math.min(99, next[matchIdx].quantity + incoming.quantity),
          };
          set({ items: next });
          return;
        }
        const id = `${incoming.variantId}-${incoming.designVersionId || "std"}-${Date.now()}`;
        set({ items: [...items, { ...incoming, id }] });
      },
      updateQuantity: (id, quantity) =>
        set({
          items:
            quantity <= 0
              ? get().items.filter((i) => i.id !== id)
              : get().items.map((i) =>
                  i.id === id ? { ...i, quantity: Math.min(99, quantity) } : i
                ),
        }),
      removeItem: (id) => set({ items: get().items.filter((i) => i.id !== id) }),
      clearCart: () => set({ items: [] }),
    }),
    { name: "d19_v2_cart" }
  )
);
