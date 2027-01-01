import { resolveTaxRate } from "@/lib/commerce/tax";
import type { HomeBundleDeal, HomeBundleProduct } from "@/lib/commerce/home-bundles";
import type { TaxRule } from "@/types/location";

function moneyLabel(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function bundleDealBadge(deal: HomeBundleDeal) {
  if (deal.deal_price != null) {
    return `Bundle €${moneyLabel(deal.deal_price)}`;
  }
  if (deal.amount_type === "percentage" && deal.amount_value) {
    return `Bundle ${deal.amount_value}% off`;
  }
  if (deal.amount_type === "fixed" && deal.amount_value) {
    return `Bundle €${moneyLabel(deal.amount_value)} off`;
  }
  return "Bundle deal";
}

/** Tax-inclusive product price, matching homepage product cards. */
export function bundleProductPrice(
  product: HomeBundleProduct,
  taxRules: TaxRule[],
  taxRulesReady: boolean,
) {
  const basePrice = Number(product.base_price || 0);
  const netPrice = Number(product.min_offered_price || product.base_price || 0);
  const taxRate = taxRulesReady
    ? resolveTaxRate(taxRules, product.category_id)
    : null;
  const discountValue = Number(product.discount_value);
  const discountType = (product.discount_type || "").toLowerCase();
  const hasDiscountMeta =
    product.discount_value != null &&
    !Number.isNaN(discountValue) &&
    discountValue > 0;

  if (taxRate == null || netPrice <= 0) return null;

  if (
    hasDiscountMeta &&
    basePrice > 0 &&
    (discountType === "fixed" ||
      ((discountType === "percentage" || discountType === "bulk") &&
        discountValue < 100))
  ) {
    const baseWithTax = Number((basePrice * (1 + taxRate)).toFixed(2));
    return discountType === "fixed"
      ? Number(Math.max(0, baseWithTax - discountValue).toFixed(2))
      : Number((baseWithTax * (1 - discountValue / 100)).toFixed(2));
  }

  return Number((netPrice * (1 + taxRate)).toFixed(2));
}
