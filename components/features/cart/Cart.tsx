// apps/web/components/ui/Cart.tsx

"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Trash2, ShieldCheck, Truck, ArrowRight } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useSession } from "next-auth/react";
import { getProductPath } from "@/lib/catalog/product-path";
import {
  calculateTotals,
  SHIPPING_OPTIONS,
  ShippingMethod,
  MIN_ORDER_AMOUNT_EUR,
  FREE_SHIPPING_THRESHOLD,
} from "@/lib/commerce/pricing";
import { getLineGrossTotal } from "@/lib/commerce/multi-buy";
import { resolveTaxRate } from "@/lib/commerce/tax";

const FALLBACK_IMAGE = "/images/placeholder.png";

export default function Cart() {
  const { cart, removeFromCart, clearCart, increaseQty, decreaseQty, setQty } =
    useCartStore();

  const { symbol, rate = 1 } = useCurrencyStore();

  // Countries + tax rules load via GlobalDataProvider (TanStack)
  const { countries, selectedCountry, taxRules, taxRulesLoaded } =
    useGlobalStore();

  const [shippingMethod, setShippingMethod] =
    useState<ShippingMethod>("standard");

  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;
  const router = useRouter();

  const currentShippingPrice = SHIPPING_OPTIONS[shippingMethod]?.price ?? 0;

  // Wait for tax rules so guests don't briefly get the 21% fallback
  const { subtotal, tax, shipping, total } = calculateTotals(
    cart,
    currentShippingPrice,
    taxRules,
    shippingMethod,
    taxRulesLoaded,
  );

  const itemInCart = cart.length;
  const meetsMinOrder = subtotal >= MIN_ORDER_AMOUNT_EUR;
  const minOrderRemaining = Math.max(0, MIN_ORDER_AMOUNT_EUR - subtotal);

  const handleCheckout = () => {
    if (!meetsMinOrder) return;
    router.push("/checkout");
  };

  if (cart.length === 0) {
    return (
      <h1 className="notranslate text-gray-500 text-center mt-10" translate="no">
        🛒 Your cart is empty
      </h1>
    );
  }

  return (
    <div className="notranslate bg-white px-2.5 py-6 sm:p-8" translate="no">
      <div className="px-2 py-3 sm:p-6 container mx-auto">
        <div className="flex flex-wrap items-center gap-1 text-sm sm:text-base">
          <Link href={"/"}>
            <p className="text-[#6A7282]">Home</p>
          </Link>
          <p className="text-[#6A7282]"> / </p>
          <p className="text-[#6A7282]">Shopping Cart</p>
        </div>

        <div className="mt-3 sm:mt-5">
          <h1 className="font-bold text-2xl sm:text-5xl">Shopping Cart</h1>
        </div>

        <div className="mt-2 sm:mt-5">
          <h2 className="font-bold text-base sm:text-xl">
            {itemInCart} items in your cart
          </h2>
        </div>
      </div>

      <div className="container mx-auto px-1 py-4 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 bg-white">
        <div className="lg:col-span-2 space-y-6">
          {cart.map((item) => {
            const cleanPrice = Number(item.base_price || 0);
            const cleanQuantity = Number(item.quantity || 1);

            // 1️⃣ Safe Discount & Price Calculation Logic matching design specifications
            // If oldPrice was passed to cart, we calculate the savings badge from it.
            const originalPrice = item.oldPrice ? Number(item.oldPrice) : null;
            const discountNum = Number(item.discount_value);
            const rawSave =
              originalPrice && originalPrice > cleanPrice
                ? originalPrice - cleanPrice
                : 0;

            let activeBadge = "";
            if (originalPrice && originalPrice > cleanPrice) {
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

            const singleItemTotal = rate * cleanPrice;
            const lineCombinedTotal =
              rate *
              getLineGrossTotal({
                sku: item.sku,
                base_price: cleanPrice,
                quantity: cleanQuantity,
              });

            // Same as checkout: category → global → 21% (after rules load)
            const rulePercent = taxRulesLoaded
              ? resolveTaxRate(taxRules, item.category_id, {
                  loaded: true,
                }) * 100
              : null;

            return (
              <div
                key={item.id}
                className="bg-white border-2 border-gray-200 rounded-2xl p-3.5 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5"
              >
                <div className="h-30 w-full sm:w-24 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                  <Link
                    href={getProductPath({
                      slug: item.slug || item.id,
                      subcategory_slug: item.subcategory_slug,
                      category_slug: item.category_slug,
                    })}
                  >
                    <Image
                      src={item.image || FALLBACK_IMAGE}
                      alt={item.title || "Product"}
                      width={96}
                      height={96}
                      className="object-contain h-full w-full"
                    />
                  </Link>
                </div>

                <div className="flex-1">
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-3">
                    <div>
                      <Link
                        href={getProductPath({
                      slug: item.slug || item.id,
                      subcategory_slug: item.subcategory_slug,
                      category_slug: item.category_slug,
                    })}
                      >
                        <h3 className="font-semibold cursor-pointer hover:text-orange-600 transition-colors">
                          {item.title}
                        </h3>
                      </Link>
                      {activeBadge && (
                        <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                          <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-600 font-bold uppercase tracking-wide">
                            {activeBadge}
                          </span>
                        </div>
                      )}

                      {/* Same as checkout: show once tax rules are ready */}
                      {rulePercent != null && (
                        <div className="mt-2">
                          <span className="text-[10px] bg-gray-100 text-gray-600 rounded px-2 py-0.5 font-medium">
                            Includes {Number(rulePercent).toFixed(0)}%
                          </span>
                        </div>
                      )}
                    </div>

                    {/* <div className="sm:text-right text-sm">
                      <p className="font-normal mb-2">
                        {symbol}
                        {singleItemTotal.toFixed(2)} x {cleanQuantity}
                      </p>
                      <p className="font-normal font-semibold">
                        Total <span className="text-xs font-thin">(Incl. Tax)</span>: {symbol}
                        {lineCombinedTotal.toFixed(2)}
                      </p>
                    </div> */}

                    <div className="sm:text-right text-sm">
                      <div className="flex items-center gap-2 sm:justify-end flex-wrap mb-1">
                        {/* 3️⃣ Display Cross-out line price metrics alongside the active currency row */}
                        {originalPrice && originalPrice > cleanPrice && (
                          <span className="line-through text-gray-400 text-xs font-normal">
                            {symbol}
                            {(rate * originalPrice).toFixed(2)}
                          </span>
                        )}
                        <p className="font-medium text-gray-900">
                          {symbol}
                          {singleItemTotal.toFixed(2)}{" "}
                          <span className="text-xs text-gray-500 font-normal">
                            x {cleanQuantity}
                          </span>
                        </p>
                      </div>

                      <p className="font-semibold text-gray-900 mt-1">
                        Total{" "}
                        <span className="text-xs font-thin text-gray-500">
                          (Incl. Tax)
                        </span>
                        : {symbol}
                        {lineCombinedTotal.toFixed(2)}
                      </p>

                      {rawSave > 0 && (
                        <p className="text-xs text-green-600 font-medium mt-0.5">
                          Saved: {symbol}
                          {(rate * rawSave * cleanQuantity).toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center border border-gray-200 rounded-lg w-fit h-[44px] overflow-hidden">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.title}`}
                        onClick={() => decreaseQty(item.id, isLoggedIn)}
                        className="w-11 min-w-[44px] h-full flex items-center justify-center text-lg hover:bg-gray-100 active:bg-gray-200 transition cursor-pointer select-none"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        aria-label={`Quantity of ${item.title}`}
                        value={Math.floor(cleanQuantity) || 1}
                        onChange={(e) => {
                          // Integers only — ignore empty/decimal mid-typing that can't parse cleanly
                          const raw = e.target.value;
                          if (raw === "" || raw.includes(".") || raw.includes(",")) return;
                          const value = Math.floor(Number(raw));
                          if (!Number.isFinite(value) || value < 1) return;
                          setQty(item.id, value, isLoggedIn);
                        }}
                        className="w-14 text-center outline-none font-semibold text-sm"
                      />
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.title}`}
                        onClick={() => increaseQty(item.id, isLoggedIn)}
                        className="w-11 min-w-[44px] h-full flex items-center justify-center text-lg hover:bg-gray-100 active:bg-gray-200 transition cursor-pointer select-none"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-4 text-gray-500 flex-wrap">

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id, isLoggedIn)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 py-2 px-1 text-sm font-medium text-red-500 cursor-pointer hover:text-red-700 transition-colors"
                      >
                        <Trash2 size={18} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white border-2 border-gray-200 rounded-2xl p-6 h-fit space-y-4">
          <h2 className="font-semibold text-lg pt-2">Summary</h2>

          <div className="flex justify-between text-sm">
            <span>
              Subtotal{" "}
              <span className="text-xs text-gray-400">(Incl. Tax)</span>
            </span>
            <span>
              {symbol}
              {(rate * Number(subtotal || 0)).toFixed(2)}
            </span>
          </div>

          {/* 🌟 Clear breakdown transparency matching checkout layout specs */}
          <div className="flex justify-between text-xs text-gray-500 italic">
            <span>Estimated Included Tax</span>
            <span>
              {symbol}
              {(rate * Number(tax || 0)).toFixed(2)}
            </span>
          </div>

          <hr className="my-2" />

          <div className="flex justify-between font-semibold text-xl">
            <h2>Order Total</h2>
            <span>
              {symbol}
              {(rate * Number(subtotal || 0)).toFixed(2)}
            </span>
          </div>

          {!meetsMinOrder ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Minimum order amount is €{MIN_ORDER_AMOUNT_EUR.toFixed(2)}. Add €
              {minOrderRemaining.toFixed(2)} more to checkout.
            </div>
          ) : null}

          <button
            onClick={handleCheckout}
            disabled={!meetsMinOrder}
            className={`w-full mt-4 py-3 rounded-xl flex items-center justify-center font-medium ${
              meetsMinOrder
                ? "cursor-pointer bg-linear-to-r from-[#FF6900] to-[#F83701] hover:bg-orange-600 text-white"
                : "cursor-not-allowed bg-gray-300 text-gray-500"
            }`}
          >
            Proceed to Checkout
            <ArrowRight className="text-inherit ml-4 size-[20]" />
          </button>

          <Link href={"/"}>
            <button className="w-full border py-3 rounded-xl text-sm font-medium cursor-pointer bg-white hover:bg-gray-50 transition-colors">
              Continue Shopping
            </button>
          </Link>

          <div className="mt-6 space-y-2 text-sm text-gray-500 pt-2">
            <div className="pb-1">
              <Image
                src="/assets/trust/webshop-keurmerk.png"
                alt="Webshop Keurmerk"
                width={160}
                height={50}
                className="h-9 w-auto sm:h-10"
              />
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-green-500" />
              Secure Checkout
            </div>
            <div className="flex items-center gap-2">
              <Truck size={16} className="text-orange-500" />
              Free Shipping on orders over {symbol}
              {(rate * FREE_SHIPPING_THRESHOLD).toFixed(2)} on Standard Delivery
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


