/** Meta (Facebook) Pixel event helpers. Pixel is loaded in components/seo/MetaPixel.tsx */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

const DEFAULT_CURRENCY = "EUR";

type MetaAddToCartInput = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  currency?: string;
};

/** Fire Meta Pixel AddToCart when a product is added to the cart. */
export function trackMetaAddToCart(item: MetaAddToCartInput) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;

  const quantity = Math.max(1, Number(item.quantity) || 1);
  const price = Number(Number(item.price).toFixed(2));
  const value = Number((price * quantity).toFixed(2));
  const currency = item.currency || DEFAULT_CURRENCY;
  const contentId = String(item.id);

  window.fbq("track", "AddToCart", {
    content_ids: [contentId],
    content_type: "product",
    content_name: item.name,
    contents: [{ id: contentId, quantity }],
    value,
    currency,
  });
}
