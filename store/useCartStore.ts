// apps/web/store/useCartStore.ts

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCurrencyStore } from "./useCurrencyStore";
import { useGlobalStore } from "./useGlobalStore";
import { useToastStore } from "./useToastStore";
import { calculateTotals } from "@/lib/commerce/pricing";
import { toGa4Item, trackAddToCart } from "@/lib/seo/ecommerce";
import type { CartState } from "@/types/cart";

export type { CartItem, CartState, CartActionOptions } from "@/types/cart";


export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      cart: [],

      addToCart: async (item, isLoggedIn, options) => {
        const normalizeId = (id: string | number) =>
          id.toString().toLowerCase().trim();

        // Whole numbers only — no decimal quantities in the cart
        let addQty = Math.max(1, Math.floor(Number(options?.quantity) || 1));
        const targetId = normalizeId(item.id);
        const existing = get().cart.find((i) => normalizeId(i.id) === targetId);

        // Cap by stock when we know it (do not add more than available)
        const stockRaw = Number(item.stock ?? existing?.stock);
        const hasStock = Number.isFinite(stockRaw) && stockRaw >= 0;
        const stock = hasStock ? stockRaw : undefined;
        const currentQty = existing?.quantity ?? 0;

        if (hasStock) {
          const room = Math.max(0, stockRaw - currentQty);
          if (room <= 0) {
            if (options?.showToast !== false) {
              useToastStore.getState().show({
                variant: "increased",
                title: "Stock limit reached",
                subtitle: `Only ${stockRaw} available`,
                anchor: options?.anchor,
              });
            }
            return;
          }
          addQty = Math.min(addQty, room);
        }

        let updatedCart;

        if (existing) {
          updatedCart = get().cart.map((i) =>
            normalizeId(i.id) === targetId
              ? {
                  ...i,
                  quantity: i.quantity + addQty,
                  ...(item.sku ? { sku: item.sku } : {}),
                  ...(stock !== undefined ? { stock } : {}),
                }
              : i,
          );
        } else {
          updatedCart = [
            ...get().cart,
            {
              ...item,
              id: targetId,
              quantity: addQty,
              ...(stock !== undefined ? { stock } : {}),
            },
          ];
        }

        set({ cart: updatedCart });

        trackAddToCart(
          toGa4Item({
            id: item.id,
            name: item.title,
            category: item.category_slug,
            price: Number(item.base_price) || 0,
            quantity: addQty,
          }),
        );

        const newQty = existing ? existing.quantity + addQty : addQty;
        if (options?.showToast !== false) {
          if (existing) {
            useToastStore.getState().show({
              variant: "increased",
              title: "Quantity increased",
              subtitle: `You now have ${newQty} in your cart`,
              anchor: options?.anchor,
            });
          } else {
            useToastStore.getState().show({
              variant: "added",
              title: "Added to cart!",
              subtitle:
                addQty > 1
                  ? `${addQty} items added successfully`
                  : "Item added successfully",
              anchor: options?.anchor,
            });
          }
        }

        if (!isLoggedIn) return;

        const currentCurrencyState = useCurrencyStore.getState();
        const currentGlobalState = useGlobalStore.getState();

        // Calculate financials for this line item using your updated core utility
        const { lineItems } = calculateTotals(
          [{ ...item, quantity: addQty }],
          0,
          currentGlobalState.taxRules,
        );

        const stampedItem = lineItems[0];

        try {
          await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              product_id: item.id,
              price: item.base_price,
              quantity: addQty,
              country: currentGlobalState.selectedCountry || "NL",
              exchange_rate: currentCurrencyState.rate || 1.0,
              tax_rate: stampedItem?.tax_rate || 0.0,
              tax_amount: stampedItem?.tax_amount || 0.0,
            }),
          });
        } catch (err) {
          console.error("Cart sync failed", err);
        }
      },

      // ---------------- REMOVE ----------------

      removeFromCart: async (id, isLoggedIn) => {
        const targetId = id.toString();

        set({
          cart: get().cart.filter((i) => i.id.toString() !== targetId),
        });

        if (!isLoggedIn) return;

        try {
          const res = await fetch("/api/cart", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ product_id: id }),
          });

          if (!res.ok) {
            throw new Error("Delete failed");
          }
        } catch (err) {
          console.error("Remove failed, reverting", err);

          const res = await fetch("/api/cart");
          const dbCart = await res.json();

          set({
            cart: dbCart.map((item: any) => ({
              id: item.product_id,
              title: item.title || "Product",
              base_price: Number(item.base_price),
              quantity: item.quantity,
              image: item.image || "",
              slug: item.slug || "",
              category_id: item.category_id || "",
              category_slug: item.category_slug || "",
              subcategory_slug: item.subcategory_slug || "",
            })),
          });
        }
      },

      // ---------------- INCREASE ----------------
      increaseQty: async (id, isLoggedIn, options) => {
        const targetId = id.toString();
        const item = get().cart.find((i) => i.id.toString() === targetId);
        if (!item) return;

        // Do not go above available stock when we know it
        const stock = Number(item.stock);
        if (Number.isFinite(stock) && stock >= 0 && item.quantity >= stock) {
          useToastStore.getState().show({
            variant: "increased",
            title: "Stock limit reached",
            subtitle: `Only ${stock} available`,
            anchor: options?.anchor,
          });
          return;
        }

        const newQty = item.quantity + 1;

        set({
          cart: get().cart.map((i) =>
            i.id.toString() === targetId
              ? { ...i, quantity: newQty }
              : i,
          ),
        });
        useToastStore.getState().show({
          variant: "increased",
          title: "Quantity increased",
          subtitle: `You now have ${newQty} in your cart`,
          anchor: options?.anchor,
        });

        if (!isLoggedIn) return;

        try {
          await fetch("/api/cart/update", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              product_id: id,
              delta: 1,
              country: useGlobalStore.getState().selectedCountry || "NL",
            }),
          });
        } catch (err) {
          console.error("Increase failed", err);
        }
      },

      // ---------------- DECREASE ----------------
      decreaseQty: async (id, isLoggedIn) => {
        const targetId = id.toString();
        const item = get().cart.find((i) => i.id.toString() === targetId);

        if (!item) return;

        if (item.quantity === 1) {
          return get().removeFromCart(id, isLoggedIn);
        }

        set({
          cart: get().cart.map((i) =>
            i.id.toString() === targetId
              ? { ...i, quantity: i.quantity - 1 }
              : i,
          ),
        });

        if (!isLoggedIn) return;

        try {
          await fetch("/api/cart/update", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              product_id: id,
              delta: -1,
            }),
          });
        } catch (err) {
          console.error("Decrease failed", err);
        }
      },

      setQty: async (id, quantity, isLoggedIn) => {
        // Whole numbers only — round down so 2.7 becomes 2, never keep decimals
        let qty = Math.max(1, Math.floor(Number(quantity)) || 1);

        const targetId = id.toString();
        const item = get().cart.find((i) => i.id.toString() === targetId);
        const stock = Number(item?.stock);
        // Cap typed quantity to stock when known
        if (Number.isFinite(stock) && stock >= 0) {
          qty = Math.min(qty, Math.max(1, stock));
        }

        set({
          cart: get().cart.map((i) =>
            i.id.toString() === targetId ? { ...i, quantity: qty } : i,
          ),
        });

        if (!isLoggedIn) return;

        try {
          await fetch("/api/cart/set-qty", {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              product_id: id,
              quantity: qty,
              country: useGlobalStore.getState().selectedCountry || "NL",
            }),
          });
        } catch (err) {
          console.error("Set qty failed", err);
        }
      },

      setCart: (items) => set({ cart: items }),

      clearCart: async (isLoggedIn = false) => {
        set({ cart: [] });

        if (typeof window !== "undefined") {
          localStorage.removeItem("cart-storage");
        }

        if (!isLoggedIn) return;

        try {
          await fetch("/api/cart", {
            method: "DELETE",
          });
        } catch (err) {
          console.error("Failed to clear DB cart:", err);
        }
      },

      // 🟢 2. Implement the Guest Price Updates execution sequence
      refreshGuestPrices: async (countryCode: string) => {
        const currentItems = get().cart;
        if (currentItems.length === 0) return;

        try {
          const ids = currentItems.map((i) => i.id).join(",");
          // Fetches the regional prices for the localized guest items
          const res = await fetch(
            `/api/products/batch-prices?ids=${ids}&country=${countryCode}`,
          );
          if (!res.ok) return;

          const pricingMap = await res.json(); // Map layout structure: { [product_id]: price }

          const updatedCart = currentItems.map((item) => ({
            ...item,
            // Replaces base price with localized price if available
            base_price:
              pricingMap[item.id] !== undefined
                ? Number(pricingMap[item.id])
                : item.base_price,
          }));

          set({ cart: updatedCart });
        } catch (err) {
          console.error("Failed to update guest prices context safely:", err);
        }
      },
    }),
    {
      name: "cart-storage",
      version: 1,
      migrate: (state: any): CartState => {
        return {
          cart: (state?.cart || []).map((i: any) => ({
            ...i,
            id: i.id?.toString(),
          })),
          addToCart: () => {},
          removeFromCart: () => {},
          increaseQty: () => {},
          decreaseQty: () => {},
          setQty: () => {},
          setCart: () => {},
          clearCart: () => {},
          refreshGuestPrices: async () => {},
        };
      },
    },
  ),
);
