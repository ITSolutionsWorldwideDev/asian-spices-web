// apps/web/store/useWishlistStore.ts

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WishlistState } from "@/types/wishlist";

export type { WishlistItem, WishlistState } from "@/types/wishlist";

/**
 * Local wishlist only (guest + optimistic UI).
 * Server sync goes through tanstack-queries/wishlist.
 */
export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],

      addToWishlist: async (item) => {
        if (!item.id) {
          console.error("Invalid wishlist item:", item);
          return;
        }

        const exists = get().items.some(
          (i) => String(i.id) === String(item.id),
        );
        if (exists) return;

        set({
          items: Array.from(
            new Map(
              [...get().items, item].map((i) => [String(i.id), i]),
            ).values(),
          ),
        });
      },

      removeFromWishlist: async (id) => {
        set({
          items: get().items.filter((i) => String(i.id) !== String(id)),
        });
      },

      toggleWishlist: async (item) => {
        const exists = get().items.some(
          (i) => String(i.id) === String(item.id),
        );

        if (exists) {
          await get().removeFromWishlist(item.id);
        } else {
          await get().addToWishlist(item);
        }
      },

      isInWishlist: (id) =>
        get().items.some((item) => String(item.id) === String(id)),

      setWishlist: (items) => {
        if (!Array.isArray(items)) return;
        set({
          items: items
            .map((item) => ({
              ...item,
              name: item.name || "Product",
              // Force price to a real number for currency math
              base_price: Number(item.base_price || 0),
            }))
            .filter((item) => item.id && item.name),
        });
      },

      clearWishlist: async () => {
        set({ items: [] });
      },
    }),
    {
      name: "wishlist-storage",
      version: 1,

      migrate: (persistedState: any) => ({
        items: Array.isArray(persistedState?.items) ? persistedState.items : [],
      }),
    },
  ),
);
