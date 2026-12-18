/** Meta (Facebook) Pixel + Conversions API event helpers. Pixel is loaded in components/seo/MetaPixel.tsx */

import type { MetaCustomData, MetaStandardEventName } from "@/types/meta";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

const DEFAULT_CURRENCY = "EUR";

type MetaProductInput = {
  id: string;
  name: string;
  category?: string;
  price: number;
  quantity?: number;
  currency?: string;
};

type MetaCheckoutItemInput = {
  id: string;
  price: number;
  quantity: number;
};

function generateMetaEventId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Send matching eventId to server CAPI route so browser & server events deduplicate cleanly. */
function sendMetaEventToServer(
  eventName: MetaStandardEventName,
  eventId: string,
  customData: MetaCustomData,
) {
  if (typeof window === "undefined") return;

  fetch("/api/meta/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      eventName,
      eventId,
      eventSourceUrl: window.location.href,
      customData,
    }),
  }).catch(() => {});
}

function fireHybridMetaEvent(
  eventName: MetaStandardEventName,
  eventId: string,
  customData: MetaCustomData,
) {
  if (typeof window === "undefined") return;

  if (typeof window.fbq === "function") {
    window.fbq("track", eventName, customData, { eventID: eventId });
  }

  sendMetaEventToServer(eventName, eventId, customData);
}

/** Fire Meta ViewContent when a product page is viewed. */
export function trackMetaViewContent(item: MetaProductInput) {
  const price = Number(Number(item.price).toFixed(2));
  const currency = item.currency || DEFAULT_CURRENCY;
  const contentId = String(item.id);
  const eventId = generateMetaEventId("view");

  fireHybridMetaEvent("ViewContent", eventId, {
    content_ids: [contentId],
    content_type: "product",
    content_name: item.name,
    ...(item.category ? { content_category: item.category } : {}),
    contents: [{ id: contentId, quantity: 1, item_price: price }],
    value: price,
    currency,
  });
}

/** Fire Meta AddToCart when a product is added to the cart. */
export function trackMetaAddToCart(item: MetaProductInput) {
  const quantity = Math.max(1, Number(item.quantity) || 1);
  const price = Number(Number(item.price).toFixed(2));
  const value = Number((price * quantity).toFixed(2));
  const currency = item.currency || DEFAULT_CURRENCY;
  const contentId = String(item.id);
  const eventId = generateMetaEventId("atc");

  fireHybridMetaEvent("AddToCart", eventId, {
    content_ids: [contentId],
    content_type: "product",
    content_name: item.name,
    contents: [{ id: contentId, quantity, item_price: price }],
    value,
    currency,
  });
}

/** Fire Meta InitiateCheckout when checkout opens with cart items. */
export function trackMetaInitiateCheckout(
  items: MetaCheckoutItemInput[],
  currency = DEFAULT_CURRENCY,
) {
  if (!items.length) return;

  const contents = items.map((item) => ({
    id: String(item.id),
    quantity: Math.max(1, Number(item.quantity) || 1),
    item_price: Number(Number(item.price).toFixed(2)),
  }));
  const value = Number(
    contents.reduce((sum, item) => sum + item.item_price * item.quantity, 0).toFixed(2),
  );
  const numItems = contents.reduce((sum, item) => sum + item.quantity, 0);
  const eventId = generateMetaEventId("ic");

  fireHybridMetaEvent("InitiateCheckout", eventId, {
    content_ids: contents.map((item) => item.id),
    content_type: "product",
    contents,
    num_items: numItems,
    value,
    currency,
  });
}

/** Fire browser Meta Purchase using deterministic `purchase_<transactionId>` to deduplicate with CAPI webhook. */
export function trackMetaPurchase(params: {
  transactionId: string;
  value: number;
  items: MetaCheckoutItemInput[];
  currency?: string;
}) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  if (!params.transactionId || !params.items.length) return;

  const contents = params.items.map((item) => ({
    id: String(item.id),
    quantity: Math.max(1, Number(item.quantity) || 1),
    item_price: Number(Number(item.price).toFixed(2)),
  }));

  // Same eventID used by server-side sendMetaPurchaseEventForOrder so Meta deduplicates
  const eventId = `purchase_${params.transactionId}`;

  window.fbq(
    "track",
    "Purchase",
    {
      content_ids: contents.map((item) => item.id),
      content_type: "product",
      contents,
      num_items: contents.reduce((sum, item) => sum + item.quantity, 0),
      value: Number(Number(params.value).toFixed(2)),
      currency: params.currency || DEFAULT_CURRENCY,
      order_id: params.transactionId,
    },
    { eventID: eventId },
  );
}
