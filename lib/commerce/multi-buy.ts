/** SKU15265: buy exactly 2 for EUR 29.99 incl. VAT. Any other qty = normal price. */

export const MULTI_BUY_SKU = "15265";
export const MULTI_BUY_QTY = 2;
export const MULTI_BUY_PRICE = 29.99;

export function normalizeSku(sku: string | null | undefined): string {
  return String(sku || "").replace(/\D/g, "");
}

export function isMultiBuySku(sku: string | null | undefined): boolean {
  return normalizeSku(sku) === MULTI_BUY_SKU;
}

/** Line total: 29.99 only when this SKU qty is exactly 2. */
export function getLineGrossTotal(input: {
  sku?: string | null;
  base_price: number;
  quantity: number;
}): number {
  const unit = Number(input.base_price || 0);
  const qty = Number(input.quantity || 1);
  if (isMultiBuySku(input.sku) && qty === MULTI_BUY_QTY) {
    return MULTI_BUY_PRICE;
  }
  return unit * qty;
}

/** Unit price stored on orders so price x qty = charged total. */
export function getEffectiveUnitPrice(input: {
  sku?: string | null;
  base_price: number;
  quantity: number;
}): number {
  const unit = Number(input.base_price || 0);
  const qty = Number(input.quantity || 1);
  if (isMultiBuySku(input.sku) && qty === MULTI_BUY_QTY && qty > 0) {
    return MULTI_BUY_PRICE / qty;
  }
  return unit;
}

export function getMultiBuyBadgeLabel(
  sku: string | null | undefined,
): string | null {
  if (!isMultiBuySku(sku)) return null;
  return "Buy 2 in \u20AC29.99";
}
