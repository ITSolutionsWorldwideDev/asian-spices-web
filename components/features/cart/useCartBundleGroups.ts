"use client";

import { useEffect, useMemo, useState } from "react";
import { useCartStore } from "@/store/useCartStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import {
  groupCartByBundles,
  type GroupedCart,
} from "@/lib/commerce/cart-bundle-groups";
import type { HomeBundleDeal } from "@/lib/commerce/home-bundles";
import { enqueueBundleSave } from "@/store/bundleCartQueue";

const BUNDLE_CACHE_PREFIX = "bundle-deals:";

function readCachedDeals(country: string): HomeBundleDeal[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(`${BUNDLE_CACHE_PREFIX}${country}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedDeals(country: string, deals: HomeBundleDeal[]) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      `${BUNDLE_CACHE_PREFIX}${country}`,
      JSON.stringify(deals),
    );
  } catch {
    // Ignore storage limits; the cart still groups after the fetch.
  }
}

export function useCartBundleGroups(
  initialDeals?: HomeBundleDeal[],
): GroupedCart & { ready: boolean } {
  const cart = useCartStore((state) => state.cart);
  const country = useGlobalStore((state) => state.selectedCountry) || "NL";
  const [deals, setDeals] = useState<HomeBundleDeal[]>(initialDeals ?? []);
  const [ready, setReady] = useState(initialDeals !== undefined);

  useEffect(() => {
    if (initialDeals) writeCachedDeals(country, initialDeals);

    const cached = initialDeals ? null : readCachedDeals(country);
    if (cached) {
      setDeals(cached);
      setReady(true);
    }

    let cancelled = false;

    fetch(`/api/bundles?country=${country}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        const next = Array.isArray(data) ? data : [];
        setDeals(next);
        writeCachedDeals(country, next);
      })
      .catch(() => {
        if (!cancelled && !cached && !initialDeals) setDeals([]);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [country, initialDeals]);

  const grouped = useMemo(() => groupCartByBundles(cart, deals), [cart, deals]);
  return { ...grouped, ready };
}

export function useCartLineCount() {
  const { lineCount, ready } = useCartBundleGroups();
  const cartLength = useCartStore((state) => state.cart.length);
  return ready ? lineCount : cartLength;
}

function pricesFor(groupProducts: { id: string }[], cart: { id: string; base_price: number }[]) {
  const prices: Record<string, number> = {};
  for (const product of groupProducts) {
    const item = cart.find(
      (entry) => entry.id.toString() === product.id.toString(),
    );
    if (item) prices[product.id] = Number(item.base_price || 0);
  }
  return prices;
}

function currentBundleQuantity(
  cart: { id: string; quantity: number }[],
  productIds: string[],
) {
  return Math.min(
    ...productIds.map(
      (id) =>
        cart.find((item) => item.id.toString() === id.toString())?.quantity || 0,
    ),
  );
}

async function reloadLoggedInCart(country: string) {
  const cartRes = await fetch(`/api/cart?country=${country}`);
  if (!cartRes.ok) return;
  const dbCart = await cartRes.json();
  if (!Array.isArray(dbCart)) return;
  useCartStore.getState().setCart(
    dbCart.map((item: any) => ({
      id: item.product_id,
      title: item.title || "Product",
      base_price: Number(item.base_price),
      quantity: item.quantity,
      image: item.image || "",
      slug: item.slug || "",
      category_id: item.category_id ? String(item.category_id) : "",
      category_slug: item.category_slug || "",
      subcategory_slug: item.subcategory_slug || "",
      stock: item.stock == null ? undefined : Number(item.stock),
    })),
  );
}

export async function setBundleCartQuantity(
  bundleId: string,
  quantity: number,
  isLoggedIn: boolean,
  productIds: string[],
) {
  const cart = useCartStore.getState().cart;
  const country = useGlobalStore.getState().selectedCountry || "NL";
  const current = currentBundleQuantity(cart, productIds);
  const next = Math.max(0, Math.floor(quantity));

  const updated = cart
    .map((item) => {
      if (!productIds.some((id) => id.toString() === item.id.toString())) {
        return item;
      }
      const leftover = Math.max(0, item.quantity - current);
      const nextQty = leftover + next;
      return nextQty > 0 ? { ...item, quantity: nextQty } : null;
    })
    .filter((item): item is (typeof cart)[number] => Boolean(item));

  useCartStore.getState().setCart(updated);

  if (!isLoggedIn) return;

  const save = enqueueBundleSave(async () => {
    const res = await fetch("/api/cart/bundle", {
      method: next === 0 ? "DELETE" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bundle_id: bundleId,
        quantity: next,
        country,
        prices: pricesFor(
          productIds.map((id) => ({ id })),
          cart,
        ),
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Could not update the bundle.");
    }
  });

  try {
    await save;
  } catch (error) {
    await reloadLoggedInCart(country).catch(() => {
      useCartStore.getState().setCart(cart);
    });
    throw error;
  }
}

export async function setLeftoverCartQuantity(
  productId: string,
  leftoverQuantity: number,
  reservedQuantity: number,
  isLoggedIn: boolean,
) {
  const cart = useCartStore.getState().cart;
  const country = useGlobalStore.getState().selectedCountry || "NL";
  const item = cart.find(
    (entry) => entry.id.toString() === productId.toString(),
  );
  if (!item) return;

  const leftover = Math.max(0, Math.floor(leftoverQuantity));
  const reserved = Math.max(0, Math.floor(reservedQuantity));
  let nextTotal = reserved + leftover;

  const stock = item.stock == null ? NaN : Number(item.stock);
  if (Number.isFinite(stock) && stock >= 0) {
    nextTotal = Math.min(nextTotal, stock);
  }

  const previousCart = cart;
  if (nextTotal <= 0) {
    useCartStore.getState().setCart(
      cart.filter((entry) => entry.id.toString() !== productId.toString()),
    );
  } else {
    useCartStore.getState().setCart(
      cart.map((entry) =>
        entry.id.toString() === productId.toString()
          ? { ...entry, quantity: nextTotal }
          : entry,
      ),
    );
  }

  if (!isLoggedIn) return;

  const delta = nextTotal - item.quantity;
  if (!delta) return;

  try {
    if (nextTotal <= 0) {
      const res = await fetch("/api/cart", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId }),
      });
      if (!res.ok) throw new Error("Could not remove the product.");
      return;
    }

    const res = await fetch("/api/cart/update", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: productId,
        delta,
        country,
      }),
    });
    if (!res.ok) throw new Error("Could not update the product.");
  } catch (error) {
    await reloadLoggedInCart(country).catch(() => {
      useCartStore.getState().setCart(previousCart);
    });
    throw error;
  }
}

export async function changeBundleCartQuantity(
  bundleId: string,
  change: number | "remove",
  isLoggedIn: boolean,
  productIds: string[],
) {
  const cart = useCartStore.getState().cart;
  const current = currentBundleQuantity(cart, productIds);
  const next =
    change === "remove" ? 0 : Math.max(0, current + Math.floor(change));
  return setBundleCartQuantity(bundleId, next, isLoggedIn, productIds);
}
