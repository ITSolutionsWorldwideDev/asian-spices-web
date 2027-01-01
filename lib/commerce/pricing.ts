// lib/pricing.ts

import type { CartItem } from "@/types/cart";
import { resolveTaxRate } from "@/lib/commerce/tax";

export const FREE_SHIPPING_THRESHOLD = 50;
export const MIN_ORDER_AMOUNT_EUR = 10;
export const BASE_CURRENCY = "EUR";

export interface LineItemFinancials {
  id: string;
  gross_subtotal: number;
  tax_rate: number;
  tax_amount: number;
}

export const SHIPPING_OPTIONS = {
  standard: { label: "Standard Shipping", price: 5.99 },
  express: { label: "Express Shipping", price: 12.99 },
  overnight: { label: "Overnight Shipping", price: 24.99 },
} as const;

export type ShippingMethod = keyof typeof SHIPPING_OPTIONS;

// Keep money on 2 decimal places, same as promo and offer discounts.
export function roundMoney(value: number) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

// Keep VAT on 5 decimal places during calculation. Screens still show 2 decimals.
export function roundTax(value: number) {
  return Math.round((Number(value) || 0) * 100000) / 100000;
}

export function calculateTotals(
  cart: CartItem[],
  shippingCost: number,
  taxRules: any[],
  shippingCodeOrName?: string,
  taxReady: boolean = true,
) {
  let totalCalculatedTax = 0;
  const lineItemFinancials: LineItemFinancials[] = [];

  const subtotal = cart.reduce((acc, item) => {
    const base_price = Number(item.base_price || 0);
    const quantity = Number(item.quantity || 1);
    const itemGrossTotal = roundMoney(base_price * quantity);

    // category → global → 21% (only after tax rules have loaded)
    const activeRate = resolveTaxRate(taxRules, item.category_id, {
      loaded: taxReady,
    });

    // 3️⃣ Extract embedded tax amount from the gross price: Gross - (Gross / (1 + Rate))
    const extractedTaxAmount = roundTax(
      itemGrossTotal - itemGrossTotal / (1 + activeRate),
    );

    totalCalculatedTax += extractedTaxAmount;

    lineItemFinancials.push({
      id: item.id,
      gross_subtotal: itemGrossTotal,
      tax_rate: activeRate,
      tax_amount: extractedTaxAmount,
    });

    return acc + itemGrossTotal;
  }, 0);

  const isStandardMethod =
    shippingCodeOrName?.toLowerCase() === "standard" ||
    shippingCodeOrName?.toLowerCase() === "standard delivery" ||
    shippingCodeOrName?.toLowerCase() === "standard shipping" ||
    shippingCodeOrName?.toLowerCase().includes("standard");

  const shipping =
    subtotal >= FREE_SHIPPING_THRESHOLD && isStandardMethod ? 0 : shippingCost;

  // Gross Total remains subtotal + shipping since prices already contain tax
  const roundedSubtotal = roundMoney(subtotal);
  const roundedTax = roundTax(totalCalculatedTax);
  const total = roundMoney(roundedSubtotal + shipping);

  return {
    subtotal: roundedSubtotal,
    tax: roundedTax,
    shipping,
    total,
    lineItems: lineItemFinancials,
  };
}

/**
 * Applies a promo discount (already converted to the same currency as `totals`)
 * against the subtotal. The discount is capped so it can never exceed the
 * subtotal itself. Shipping is added on top of the discounted subtotal.
 */
export function applyDiscount(
  totals: { subtotal: number; tax: number; shipping: number; total: number },
  discount: number,
) {
  const cappedDiscount = roundMoney(
    Math.max(0, Math.min(discount || 0, totals.subtotal)),
  );
  const subtotal = roundMoney(Math.max(0, totals.subtotal - cappedDiscount));
  const total = roundMoney(subtotal + totals.shipping);

  return { ...totals, subtotal, discount: cappedDiscount, total };
}

export function convertPrice(
  amount: number,
  rate: number,
  currency: string,
  baseCurrency: string = BASE_CURRENCY,
) {
  if (!amount) return 0;
  if (!currency || currency === baseCurrency) return amount;
  return roundMoney(amount * (rate <= 0 ? 1 : rate));
}

export function convertTotals(
  totals: { subtotal: number; tax: number; shipping: number; total: number },
  rate: number,
  currency: string,
  baseCurrency: string = BASE_CURRENCY,
) {
  return {
    subtotal: convertPrice(totals.subtotal, rate, currency, baseCurrency),
    tax: convertPrice(totals.tax, rate, currency, baseCurrency),
    shipping: convertPrice(totals.shipping, rate, currency, baseCurrency),
    total: convertPrice(totals.total, rate, currency, baseCurrency),
  };
}

export type RecipeLikeDiscountInput = {
  discount_type: string;
  discount_value: number;
};

export function calculateRecipeLikeDiscountAmount(
  subtotal: number,
  discount: RecipeLikeDiscountInput,
  currencyRate = 1,
) {
  const value = Number(discount.discount_value);

  if (!Number.isFinite(value) || value <= 0 || subtotal <= 0) {
    return 0;
  }

  const type = (discount.discount_type || "").toUpperCase();

  if (type === "PERCENT" || type === "PERCENTAGE") {
    return roundMoney(Math.min(subtotal, subtotal * (value / 100)));
  }

  const flatAmount = value * (currencyRate || 1);
  return roundMoney(Math.min(subtotal, flatAmount));
}

/* 
import { CartItem } from "@/store/useCartStore";

// export const TAX_RATE = 0.21;
export const FREE_SHIPPING_THRESHOLD = 50;
export const BASE_CURRENCY = "EUR";

export const SHIPPING_OPTIONS = {
  standard: { label: "Standard Shipping", price: 5.99 },
  express: { label: "Express Shipping", price: 12.99 },
  overnight: { label: "Overnight Shipping", price: 24.99 },
} as const;

export type ShippingMethod = keyof typeof SHIPPING_OPTIONS;

export function calculateTotals(
  cart: CartItem[],
  shippingCost: number,
  taxRate: number,
  shippingCodeOrName?: string,
) {
  const subtotal = cart.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );

  // const tax = subtotal * TAX_RATE;
  const tax = subtotal * taxRate;
  const isStandardMethod =
    shippingCodeOrName?.toLowerCase() === "standard" ||
    shippingCodeOrName?.toLowerCase() === "standard delivery" ||
    shippingCodeOrName?.toLowerCase() === "standard shipping" ||
    shippingCodeOrName?.toLowerCase().includes("standard");

  const shipping =
    subtotal >= FREE_SHIPPING_THRESHOLD && isStandardMethod ? 0 : shippingCost;

  
  // const total = subtotal + tax + shipping;
  const total = subtotal + shipping;

  return { subtotal, tax, shipping, total };
}

export function convertPrice(
  amount: number,
  rate: number,
  currency: string,
  baseCurrency: string = BASE_CURRENCY,
) {
  if (!amount) return 0;

  if (!currency || currency === baseCurrency) {
    return amount;
  }

  const safeRate = rate <= 0 ? 1 : rate;
  return amount * safeRate;

  // return amount * rate;
}

export function safeNumber(value: any): number {
  const n = Number(value);
  return isNaN(n) ? 0 : n;
}

export function convertTotals(
  totals: {
    subtotal: number;
    tax: number;
    shipping: number;
    total: number;
  },
  rate: number,
  currency: string,
  baseCurrency: string = BASE_CURRENCY,
) {
  return {
    subtotal: convertPrice(totals.subtotal, rate, currency, baseCurrency),
    tax: convertPrice(totals.tax, rate, currency, baseCurrency),
    shipping: convertPrice(totals.shipping, rate, currency, baseCurrency),
    total: convertPrice(totals.total, rate, currency, baseCurrency),
  };
} */
