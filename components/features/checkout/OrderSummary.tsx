//  components/layout/checkout/OrderSummary.tsx

"use client";

import { useState } from "react";
import Image from "next/image";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";

import type { CartItem } from "@/types/cart";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useRecipeDiscountStore } from "@/store/useRecipeDiscountStore";
import {
  SHIPPING_OPTIONS,
  ShippingMethod,
  FREE_SHIPPING_THRESHOLD,
  calculateRecipeLikeDiscountAmount,
  roundMoney,
} from "@/lib/commerce/pricing";
import { resolveTaxRate } from "@/lib/commerce/tax";
import BundleCartLine from "@/components/features/cart/BundleCartLine";
import { useCartBundleGroups } from "@/components/features/cart/useCartBundleGroups";

interface Props {
  items: CartItem[];
  // shippingMethod: ShippingMethod;
  shippingMethod: string;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  shippingMethodName?: string;
  deliveryDaysText?: string;
  // Discount already converted to the display currency, computed by the parent
  // from the raw EUR amount reported via onPromoApplied - kept as the single
  // source of truth so the displayed total always matches what's actually charged.
  promoDiscount?: number;
  ruleDiscount?: number;
  freeBagCount?: number;
  bundleNotices?: {
    rule_id: string;
    complete: boolean;
    applied: boolean;
    missing: { id: string; name: string; path?: string }[];
    products: { id: string; name: string }[];
  }[];
  onPromoApplied?: (
    result: { code: string; discountAmountEur: number } | null,
  ) => void;
}

export default function OrderSummary({
  items,
  shippingMethod,
  subtotal: initialSubtotal,
  tax: initialTax,
  shipping,
  total: initialTotal,
  shippingMethodName = "Shipping",
  deliveryDaysText,
  promoDiscount = 0,
  ruleDiscount = 0,
  freeBagCount = 0,
  bundleNotices = [],
  onPromoApplied,
}: Props) {
  // const { taxRate, taxName } = useGlobalStore();

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);

  const isValidShippingMethod = (method: any): method is ShippingMethod => {
    return method in SHIPPING_OPTIONS;
  };

  const safeMethod: ShippingMethod = isValidShippingMethod(shippingMethod)
    ? shippingMethod
    : "standard";

  const { symbol, rate } = useCurrencyStore();
  const { taxRules, taxRulesLoaded } = useGlobalStore();
  const { appliedDiscount, clearDiscount } = useRecipeDiscountStore();
  const groupedCart = useCartBundleGroups();
  const summaryItems = groupedCart.ready ? groupedCart.items : [];

  let derivedSubtotal = 0;
  let totalOrderSavings = 0;

  const mappedItems = items.map((item: any) => {
    let itemPrice = Number(item.base_price || 0);
    const itemQuantity = Number(item.quantity || 1);

    let originalPrice = item.oldPrice ? Number(item.oldPrice) : null;
    let discountNum = Number(item.discount_value);
    let discountType = item.discount_type;

    // Check if item has a conditional promo code requirement matching the current applied promo
    const itemRequiresPromo = item.promo_code && item.promo_code.trim() !== "";
    const isPromoAppliedMatched =
      itemRequiresPromo &&
      appliedPromo &&
      item.promo_code.toLowerCase() === appliedPromo.toLowerCase();

    // If a promo code is active, apply the discount parameters even if it was hidden in saleOnly
    const isProductDiscounted =
      (originalPrice && originalPrice > itemPrice) || isPromoAppliedMatched;

    // Calculate actual active raw structural save per item unit
    const rawSave =
      isProductDiscounted && originalPrice && originalPrice > itemPrice
        ? originalPrice - itemPrice
        : 0;

    if (rawSave > 0) {
      totalOrderSavings += rawSave * itemQuantity;
    }

    // Round the unit first so unit x qty matches the line total.
    const itemTotalPrice = roundMoney(roundMoney(rate * itemPrice) * itemQuantity);
    derivedSubtotal += itemPrice * itemQuantity;

    let activeBadge = "";
    if (isProductDiscounted && originalPrice && originalPrice > itemPrice) {
      if (discountType === "percentage" || discountType === "Bulk") {
        activeBadge =
          item.discount_value && !isNaN(discountNum)
            ? `${item.discount_value}% OFF`
            : `${Math.round((rawSave / originalPrice) * 100)}% OFF`;
      } else if (discountType === "fixed") {
        activeBadge =
          item.discount_value && !isNaN(discountNum)
            ? `€${item.discount_value} OFF`
            : `€${rawSave.toFixed(2)} OFF`;
      } else {
        activeBadge = `${Math.round((rawSave / originalPrice) * 100)}% OFF`;
      }
    }

    // category → global → 21% (after rules load)
    const rulePercent = taxRulesLoaded
      ? resolveTaxRate(taxRules, item.category_id, { loaded: true }) * 100
      : null;

    return {
      ...item,
      itemPrice,
      itemQuantity,
      itemTotalPrice,
      originalPrice,
      activeBadge,
      rulePercent,
      isPromoAppliedMatched,
    };
  });

  const merchandiseSubtotal = initialSubtotal;
  const cappedPromoDiscount = Math.max(
    0,
    Math.min(Number(promoDiscount) || 0, merchandiseSubtotal),
  );
  const subtotalAfterPromo = Math.max(
    0,
    merchandiseSubtotal - cappedPromoDiscount,
  );
  const recipeDiscountAmount = appliedDiscount
    ? calculateRecipeLikeDiscountAmount(
        subtotalAfterPromo,
        appliedDiscount,
        rate || 1,
      )
    : 0;
  const cappedRuleDiscount = Math.max(
    0,
    Math.min(
      Number(ruleDiscount) || 0,
      Math.max(0, subtotalAfterPromo - recipeDiscountAmount),
    ),
  );
  // Promo + recipe like discount both reduce the subtotal itself.
  const finalSubtotal = Math.max(
    0,
    subtotalAfterPromo - recipeDiscountAmount - cappedRuleDiscount,
  );
  const finalTotal = Math.max(0, finalSubtotal + Number(shipping || 0));
  const hasSubtotalDiscount =
    cappedPromoDiscount > 0 || recipeDiscountAmount > 0 || cappedRuleDiscount > 0;

  const convertedThreshold = FREE_SHIPPING_THRESHOLD * (rate || 1);

  const amountForFreeShipping =
    merchandiseSubtotal < FREE_SHIPPING_THRESHOLD
      ? convertedThreshold - merchandiseSubtotal
      : 0;

  const hasFreeShipping = shipping <= 0;

  // Handle Promo application trigger logic - validates against the real
  // store_promo_codes table (subtotal sent in base EUR, matching how
  // discount amounts are stored).
  const handleApplyPromo = async () => {
    setPromoError(null);
    const code = promoInput.trim();
    if (!code) return;

    try {
      setApplyingPromo(true);

      const res = await fetch("/api/checkout/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: derivedSubtotal }),
      });

      const data = await res.json();

      if (!res.ok || !data.valid) {
        setAppliedPromo(null);
        onPromoApplied?.(null);
        setPromoError(data.error || "Invalid or inapplicable promo code.");
        return;
      }

      setAppliedPromo(data.code);
      onPromoApplied?.({
        code: data.code,
        discountAmountEur: data.discount_amount,
      });
    } catch {
      setPromoError("Couldn't validate that code right now. Please try again.");
    } finally {
      setApplyingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
    onPromoApplied?.(null);
  };

  return (
    <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 sm:p-6">
      <h2 className="font-semibold mb-4">Order Summary</h2>

      {bundleNotices.map((notice) => (
        <div
          key={notice.rule_id}
          className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
            notice.complete
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {notice.applied ? (
            <p className="font-medium">Bundle deal applied.</p>
          ) : notice.complete ? (
            <p className="font-medium">All bundle products are in the cart.</p>
          ) : (
            <p className="font-medium">
              Add{" "}
              {notice.missing.map((item, index) => (
                <span key={item.id}>
                  {index > 0 ? ", " : ""}
                  {item.path ? (
                    <Link href={item.path} className="underline">
                      {item.name}
                    </Link>
                  ) : (
                    item.name
                  )}
                </span>
              ))}{" "}
              to get the bundle deal.
            </p>
          )}
          <p className="mt-1 text-xs">
            Bundle: {notice.products.map((item) => item.name).join(", ")}
          </p>
        </div>
      ))}

      <div className="space-y-4 mb-6">
        {groupedCart.ready
          ? groupedCart.bundles.map((group) => (
          <BundleCartLine
            key={group.deal.id}
            group={group}
            symbol={symbol}
            rate={rate || 1}
          />
        ))
          : null}
        {summaryItems.map((item) => {
          const itemPrice = Number(item.base_price || 0);
          const itemQuantity = Number(item.quantity || 1);
          // Round the unit first so unit x qty matches the line total.
          const itemTotalPrice = roundMoney(
            roundMoney(rate * itemPrice) * itemQuantity,
          );

          // 1️⃣ Safe Discount & Cross-out Price Calculation Logic
          const originalPrice = item.oldPrice ? Number(item.oldPrice) : null;
          const discountNum = Number(item.discount_value);
          const rawSave =
            originalPrice && originalPrice > itemPrice
              ? originalPrice - itemPrice
              : 0;

          let activeBadge = "";
          if (originalPrice && originalPrice > itemPrice) {
            if (
              item.discount_type === "percentage" ||
              item.discount_type === "Bulk"
            ) {
              activeBadge =
                item.discount_value && !isNaN(discountNum)
                  ? `${item.discount_value}% OFF`
                  : `${Math.round((rawSave / originalPrice) * 100)}% OFF`;
            } else if (item.discount_type === "fixed") {
              activeBadge =
                item.discount_value && !isNaN(discountNum)
                  ? `€${item.discount_value} OFF`
                  : `€${rawSave.toFixed(2)} OFF`;
            } else {
              activeBadge = `${Math.round((rawSave / originalPrice) * 100)}% OFF`;
            }
          }

          // category → global → 21% (after rules load)
          const rulePercent = taxRulesLoaded
            ? resolveTaxRate(taxRules, item.category_id, { loaded: true }) * 100
            : null;

          return (
            <div key={item.id} className="flex gap-4">
              <div className="relative h-14 w-14 rounded-lg overflow-hidden">
                <Image
                  src={item.image || "/placeholder.jpg"}
                  alt={item.title || "Item"}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start gap-2">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {item.title}
                  </p>

                  {activeBadge && (
                    <span className="text-[9px] bg-red-100 text-red-600 rounded px-1 py-0.5 font-bold uppercase shrink-0">
                      {activeBadge}
                    </span>
                  )}
                </div>

                <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-1">
                  {originalPrice && originalPrice > itemPrice && (
                    <span className="line-through text-gray-400">
                      {symbol}
                      {roundMoney(rate * originalPrice).toFixed(2)}
                    </span>
                  )}
                  <span>
                    {symbol}
                    {roundMoney(rate * itemPrice).toFixed(2)} x {itemQuantity} =
                  </span>
                  <span className="font-medium text-gray-900">
                    {symbol}
                    {itemTotalPrice.toFixed(2)}
                  </span>
                </div>

                {rulePercent != null && (
                  <span className="text-[10px] bg-gray-100 text-gray-600 rounded px-1.5 py-0.5 font-medium inline-block mt-1">
                    Includes {Number(rulePercent).toFixed(0)}%
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-2 text-sm py-5 border-t border-gray-100">
        <div className="flex justify-between mt-3">
          <span>Subtotal</span>
          <span className="flex items-center gap-2">
            {hasSubtotalDiscount && (
              <span className="text-gray-400 line-through">
                {symbol}
                {Number(merchandiseSubtotal || 0).toFixed(2)}
              </span>
            )}
            <span>
              {symbol}
              {Number(finalSubtotal || 0).toFixed(2)}
            </span>
          </span>
        </div>

        {cappedPromoDiscount > 0 && appliedPromo && (
          <div className="flex justify-between mt-2 text-green-600 font-medium">
            <span>Promo ({appliedPromo})</span>
            <span>
              -{symbol}
              {cappedPromoDiscount.toFixed(2)}
            </span>
          </div>
        )}

        {appliedDiscount && recipeDiscountAmount > 0 && (
          <div className="flex justify-between mt-2 text-green-600 font-medium">
            <span className="pr-4">
              Recipe Like Discount ({appliedDiscount.label})
            </span>
            <span>
              -{symbol}
              {recipeDiscountAmount.toFixed(2)}
            </span>
          </div>
        )}

        {cappedRuleDiscount > 0 && (
          <div className="flex justify-between mt-2 text-green-600 font-medium">
            <span>Offer discount</span>
            <span>
              -{symbol}
              {cappedRuleDiscount.toFixed(2)}
            </span>
          </div>
        )}

        {freeBagCount > 0 && (
          <div className="flex justify-between mt-2 text-green-600 font-medium">
            <span>Free bags</span>
            <span>{freeBagCount} extra</span>
          </div>
        )}

        <div className="flex justify-between mt-3">
          <span>
            {shippingMethodName?.toLowerCase() === "standard"
              ? "Standard Shipping"
              : shippingMethodName}
          </span>
          <span className={hasFreeShipping ? "text-[#00A63E]" : ""}>
            {hasFreeShipping
              ? "FREE"
              : `${symbol}${Number(shipping || 0).toFixed(2)}`}
          </span>
        </div>

        {/* 3️⃣ Display total item discounts saved inside summary values */}
        {totalOrderSavings > 0 && (
          <div className="flex justify-between mt-2 text-green-600 font-medium">
            <span>Discounts Saved</span>
            <span>
              -{symbol}
              {(totalOrderSavings * rate).toFixed(2)}
            </span>
          </div>
        )}

        {/* 🌟 Global Breakdown Clean Label (Since value is already baked into price total) */}
        <div className="flex justify-between mt-3 text-gray-500 italic">
          <span>Total Tax</span>
          <span>
            {symbol}
            {Number(initialTax || 0).toFixed(2)}
          </span>
        </div>
      </div>

      <hr className="my-4 border-gray-100" />

      <div className="flex justify-between font-semibold text-lg text-gray-900">
        <span>Total</span>
        <span>
          {symbol}
          {Number(finalTotal || 0).toFixed(2)}
        </span>
      </div>

      <p className="text-xs text-gray-500">
        {shippingMethod === "standard" && "Delivery in 5-7 days"}
        {shippingMethod === "express" && "Delivery in 2-3 days"}
        {shippingMethod === "overnight" && "Next day delivery"}
      </p>

      <div className="bg-white border-gray-200 py-5 border-b mb-6">
        <label
          htmlFor="promo-code"
          className="block text-sm font-medium text-gray-700 mb-3"
        >
          Promo Code
        </label>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="promo-code"
            type="text"
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value)}
            placeholder="Enter code"
            disabled={!!appliedPromo || applyingPromo}
            className="w-full sm:flex-1 px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all disabled:opacity-60"
          />

          {appliedPromo ? (
            <button
              onClick={handleRemovePromo}
              className="w-full sm:w-auto px-6 py-2.5 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-all cursor-pointer"
            >
              Remove
            </button>
          ) : (
            <button
              onClick={handleApplyPromo}
              disabled={applyingPromo}
              className="w-full sm:w-auto px-6 py-2.5 bg-gray-900 border border-transparent rounded-md text-sm font-medium text-white hover:bg-black transition-all cursor-pointer disabled:opacity-60"
            >
              {applyingPromo ? "Checking..." : "Apply"}
            </button>
          )}
        </div>

        {promoError && (
          <p className="mt-2 text-xs text-red-500 font-medium">{promoError}</p>
        )}
        {appliedPromo && (
          <p className="mt-2 text-xs text-green-600 font-medium flex items-center gap-1">
            ✓ Code <span className="font-bold uppercase">"{appliedPromo}"</span>{" "}
            applied successfully!
          </p>
        )}

        {!appliedPromo && (
          <div className="mt-2.5 text-xs text-gray-500">
            <p className="font-medium text-gray-600 mb-1">Tips:</p>
            <ul className="space-y-0.5 text-gray-500">
              <li className="flex items-center gap-1.5">
                <span className="text-gray-400">•</span>
                <span>Always use Caps</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-gray-400">•</span>
                <span>No spaces</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-gray-400">•</span>
                <span>No special signs</span>
              </li>
            </ul>
          </div>
        )}

        {appliedDiscount && (
          <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
              Recipe like discount active
            </p>
            <p className="mt-1 text-sm text-gray-800">
              {appliedDiscount.recipeTitle}: {appliedDiscount.label}
            </p>
            <button
              type="button"
              onClick={clearDiscount}
              className="mt-2 text-xs font-medium text-orange-700 underline"
            >
              Remove discount
            </button>
          </div>
        )}
      </div>

      {!hasFreeShipping && amountForFreeShipping > 0 && (
        <>
          <div className="px-5 py-4 rounded-xl mt-5">
            <div className="text-[#F83600] flex items-center justify-center w-full">
              <ShoppingCart className="mr-3" />
              Add {symbol}
              {(rate * amountForFreeShipping).toFixed(2)} more for free shipping
            </div>
          </div>

          <div className="bg-linear-to-r from-[#FE8C00] to-[#F83600] px-5 py-4 rounded-xl mt-5">
            <Link href="/">
              <button className="cursor-pointer text-white flex items-center justify-center w-full">
                Continue Shopping
              </button>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

/* export default function OrderSummary({
  items,
  shippingMethod,
  subtotal,
  tax,
  shipping,
  total,
  shippingMethodName = "Shipping",
  deliveryDaysText,
}: Props) {
  const { symbol, rate } = useCurrencyStore();
  const { taxRate, taxName } = useGlobalStore();

  const isValidShippingMethod = (method: any): method is ShippingMethod => {
    return method in SHIPPING_OPTIONS;
  };

  const safeMethod: ShippingMethod = isValidShippingMethod(shippingMethod)
    ? shippingMethod
    : "standard";

  const convertedThreshold = FREE_SHIPPING_THRESHOLD * (rate || 1);

  const amountForFreeShipping =
    subtotal < FREE_SHIPPING_THRESHOLD ? convertedThreshold - subtotal : 0;

  const hasFreeShipping = shipping <= 0;

  return (
    <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 sm:p-6">
      <h2 className="font-semibold mb-4">Order Summary</h2>

      <div className="space-y-4 mb-6">
        {items.map((item) => {
          // Safe conversions to numbers to completely prevent formatting crashes
          const itemPrice = Number(item.base_price || 0);
          const itemQuantity = Number(item.quantity || 1);
          // Round the unit first so unit x qty matches the line total.
          const itemTotalPrice = roundMoney(
            roundMoney(rate * itemPrice) * itemQuantity,
          );

          return (
            <div key={item.id} className="flex gap-4">
              <div className="relative h-14 w-14 rounded-lg overflow-hidden">
                <Image
                  src={
                    item.image ||
                    "/assets/home/premium_collection/268598abe4d4ba567742332ae571b20ea98ce9d9.jpg"
                  }
                  alt={item.title || "Product item"}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="flex-1">
                <p className="text-sm font-medium">{item.title}</p>
               
                <p className="text-xs text-gray-500 space-x-0.5">
                  {symbol}
                  {itemPrice.toFixed(2)} x {itemQuantity} = {symbol}
                  {itemTotalPrice.toFixed(2)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-2 text-sm py-5">
        <div className="flex justify-between mt-3">
          <span>Subtotal</span>
          <span>
            {symbol}
            {Number(subtotal || 0).toFixed(2)}
          </span>
        </div>


        <div className="flex justify-between mt-3">
          <span>{shippingMethodName}</span>
          <span className={hasFreeShipping ? "text-[#00A63E]" : ""}>
            {hasFreeShipping
              ? "FREE"
              : `${symbol}${Number(shipping || 0).toFixed(2)}`}
          </span>
        </div>

        <div className="flex justify-between mt-3">
          <span>
            {taxName} ({(Number(taxRate || 0) * 100).toFixed(2)}%)
          </span>
          <span>
            {symbol}
            {(rate * Number(tax || 0)).toFixed(2)}
          </span>
        </div>
      </div>

      <hr className="my-4" />

      <div className="flex justify-between font-semibold text-lg">
        <span>Total</span>
        <span>
          {symbol}
          {(rate * Number(total || 0)).toFixed(2)}
        </span>
      </div>

      <p className="text-xs text-gray-500">
        {shippingMethod === "standard" && "Delivery in 5-7 days"}
        {shippingMethod === "express" && "Delivery in 2-3 days"}
        {shippingMethod === "overnight" && "Next day delivery"}
      </p>

      <div className="bg-white border-gray-200 py-5 border-b mb-6">
        <label
          htmlFor="promo-code"
          className="block text-sm font-medium text-gray-700 mb-3"
        >
          Promo Code
        </label>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="promo-code"
            type="text"
            placeholder="Enter code"
            readOnly
            className="w-full sm:flex-1 px-4 py-2.5 bg-gray-50 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />

          <button
            disabled
            className="w-full sm:w-auto px-6 py-2.5 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          >
            Apply
          </button>
        </div>

        <p className="mt-2 text-xs text-gray-500">Try: SPICE20 or WELCOME10</p>
      </div>

    
      {!hasFreeShipping && amountForFreeShipping > 0 && (
        <>
          <div className="px-5 py-4 rounded-xl mt-5">
            <div className="text-[#F83600] flex items-center justify-center w-full">
              <ShoppingCart className="mr-3" />
              Add {symbol}
              {(rate * amountForFreeShipping).toFixed(2)} more for free shipping
            </div>
          </div>

          <div className="bg-linear-to-r from-[#FE8C00] to-[#F83600] px-5 py-4 rounded-xl mt-5">
            <Link href="/">
              <button className="cursor-pointer text-white flex items-center justify-center w-full">
                Continue Shopping
              </button>
            </Link>
          </div>
        </>
      )}
    </div>
  );
} */
