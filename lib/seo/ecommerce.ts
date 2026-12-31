import {
  trackMetaAddToCart,
  trackMetaInitiateCheckout,
  trackMetaPurchase,
  trackMetaViewContent,
} from "@/lib/seo/metaPixel";

/** GA4 ecommerce events via GTM dataLayer (EUR — matches checkout/order totals). */

export type Ga4Item = {
  item_id: string;
  item_name: string;
  item_category?: string;
  price: number;
  quantity: number;
};

type EcommercePayload = {
  currency: string;
  value: number;
  items: Ga4Item[];
  transaction_id?: string;
  tax?: number;
  shipping?: number;
  coupon?: string;
};

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

const DEFAULT_CURRENCY = "EUR";

function pushEcommerce(event: string, ecommerce: EcommercePayload) {
  if (typeof window === "undefined") return;

  window.dataLayer = window.dataLayer || [];
  // Clear previous ecommerce object so items don't merge across events
  window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ecommerce });
  // NOTE: gtag() direct call removed — GTM container already forwards
  // dataLayer events to GA4 via its own GA4 event tag, so calling
  // window.gtag() here as well caused every event to fire twice in GA4.
}

export function toGa4Item(input: {
  id: string;
  name: string;
  category?: string | null;
  price: number;
  quantity?: number;
}): Ga4Item {
  return {
    item_id: String(input.id),
    item_name: input.name,
    ...(input.category ? { item_category: input.category } : {}),
    price: Number(Number(input.price).toFixed(2)),
    quantity: Math.max(1, Number(input.quantity) || 1),
  };
}

function itemsValue(items: Ga4Item[]) {
  return Number(
    items
      .reduce((sum, item) => sum + item.price * item.quantity, 0)
      .toFixed(2),
  );
}

export function trackViewItem(item: Ga4Item, currency = DEFAULT_CURRENCY) {
  pushEcommerce("view_item", {
    currency,
    value: itemsValue([item]),
    items: [item],
  });

  trackMetaViewContent({
    id: item.item_id,
    name: item.item_name,
    category: item.item_category,
    price: item.price,
    currency,
  });
}

export function trackAddToCart(item: Ga4Item, currency = DEFAULT_CURRENCY) {
  pushEcommerce("add_to_cart", {
    currency,
    value: itemsValue([item]),
    items: [item],
  });

  // Same moment as GA4 — Meta Pixel AddToCart for every cart add path
  trackMetaAddToCart({
    id: item.item_id,
    name: item.item_name,
    price: item.price,
    quantity: item.quantity,
    currency,
  });
}

export function trackBeginCheckout(
  items: Ga4Item[],
  currency = DEFAULT_CURRENCY,
  coupon?: string,
) {
  if (!items.length) return;
  pushEcommerce("begin_checkout", {
    currency,
    value: itemsValue(items),
    items,
    ...(coupon ? { coupon } : {}),
  });

  trackMetaInitiateCheckout(
    items.map((item) => ({
      id: item.item_id,
      price: item.price,
      quantity: item.quantity,
    })),
    currency,
  );
}

export function trackAddPaymentInfo(
  items: Ga4Item[],
  paymentType: string,
  currency = DEFAULT_CURRENCY,
  coupon?: string,
) {
  if (!items.length) return;
  pushEcommerce("add_payment_info", {
    currency,
    value: itemsValue(items),
    items,
    ...(coupon ? { coupon } : {}),
    ...(paymentType ? { payment_type: paymentType } : {}),
  } as EcommercePayload & { payment_type?: string });
}

export function trackPurchase(params: {
  transactionId: string;
  value: number;
  tax?: number;
  shipping?: number;
  items: Ga4Item[];
  currency?: string;
  coupon?: string;
  email?: string | null;
  phone?: string | null;
  externalId?: string | null;
}) {
  const {
    transactionId,
    value,
    tax,
    shipping,
    items,
    currency = DEFAULT_CURRENCY,
    coupon,
    email,
    phone,
    externalId,
  } = params;

  if (!transactionId || !items.length) return;

  // Avoid duplicate purchase hits across refreshes, tabs, or reopened success URLs on this browser
  try {
    const key = `gtm_purchase_${transactionId}`;
    if (sessionStorage.getItem(key) || localStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    localStorage.setItem(key, "1");
  } catch {
    // storage may be unavailable; still fire once per call site via ref
  }

  pushEcommerce("purchase", {
    currency,
    value: Number(Number(value).toFixed(2)),
    transaction_id: transactionId,
    ...(tax != null ? { tax: Number(Number(tax).toFixed(2)) } : {}),
    ...(shipping != null
      ? { shipping: Number(Number(shipping).toFixed(2)) }
      : {}),
    ...(coupon ? { coupon } : {}),
    items,
  });

  trackMetaPurchase({
    transactionId,
    value,
    currency,
    email,
    phone,
    externalId,
    items: items.map((item) => ({
      id: item.item_id,
      price: item.price,
      quantity: item.quantity,
    })),
  });
}
