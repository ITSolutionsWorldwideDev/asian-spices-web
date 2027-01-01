import type { CartItem } from "@/types/cart";
import type { HomeBundleDeal } from "@/lib/commerce/home-bundles";

export type CartBundleGroup = {
  deal: HomeBundleDeal;
  quantity: number;
  items: CartItem[];
  together: number;
  unitPrice: number;
};

export type GroupedCart = {
  bundles: CartBundleGroup[];
  items: CartItem[];
  lineCount: number;
};

function cartKey(id: string | number) {
  return String(id).toLowerCase().trim();
}

function bundleUnitPrice(deal: HomeBundleDeal, together: number) {
  if (deal.deal_price != null && Number(deal.deal_price) >= 0) {
    return Number(deal.deal_price);
  }
  if (deal.amount_type === "percentage" && deal.amount_value) {
    return Math.max(0, together * (1 - Number(deal.amount_value) / 100));
  }
  if (deal.amount_type === "fixed" && deal.amount_value) {
    return Math.max(0, together - Number(deal.amount_value));
  }
  return together;
}

/** Show each complete bundle as one cart line. Extra units stay as normal products. */
export function groupCartByBundles(
  cart: CartItem[],
  deals: HomeBundleDeal[],
): GroupedCart {
  const remaining = new Map<string, number>();
  const byId = new Map<string, CartItem>();

  for (const item of cart) {
    const id = cartKey(item.id);
    byId.set(id, item);
    remaining.set(id, (remaining.get(id) || 0) + Number(item.quantity || 0));
  }

  const bundles: CartBundleGroup[] = [];

  for (const deal of deals) {
    const productIds = deal.products.map((product) => cartKey(product.id));
    if (productIds.length < 2) continue;
    if (productIds.some((id) => (remaining.get(id) || 0) < 1)) continue;

    const quantity = Math.min(
      ...productIds.map((id) => remaining.get(id) || 0),
    );
    if (quantity < 1) continue;

    const items = productIds
      .map((id) => byId.get(id))
      .filter((item): item is CartItem => Boolean(item));
    const together = items.reduce(
      (sum, item) => sum + Number(item.base_price || 0),
      0,
    );

    bundles.push({
      deal,
      quantity,
      items,
      together,
      unitPrice: bundleUnitPrice(deal, together),
    });

    for (const id of productIds) {
      remaining.set(id, (remaining.get(id) || 0) - quantity);
    }
  }

  const items = cart
    .map((item) => {
      const quantity = remaining.get(cartKey(item.id)) || 0;
      if (quantity < 1) return null;
      return { ...item, quantity };
    })
    .filter((item): item is CartItem => Boolean(item));

  return {
    bundles,
    items,
    lineCount: bundles.length + items.length,
  };
}
