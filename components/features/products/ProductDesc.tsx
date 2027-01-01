// apps/web/components/ui/ProductDesc.tsx

"use client";

import { useEffect, useState } from "react";
import {
  Star,
  Check,
  AlertCircle,
  ShoppingCart,
} from "lucide-react";
import { useRouter } from "next/navigation";

import ProductImageGallery from "./detail/ProductImageGallery";
import ProductInfoSection from "./detail/ProductInfoSection";
import HelpAndShippingBanners from "@/components/ui/HelpAndShippingBanners";

import { Product } from "@/types/product";
import { useCartStore } from "@/store/useCartStore";
import { useSession } from "next-auth/react";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import Link from "next/link";
import { anchorFromClick } from "@/lib/cart-toast-anchor";
import { resolveTaxRate } from "@/lib/commerce/tax";
import type { TaxRule } from "@/types/location";

export default function ProductDesc({
  product,
  category,
  initialTaxRules,
}: {
  product: Product;
  category: string;
  /** SSR tax rules so prices show with JS off (same as ProductCard) */
  initialTaxRules?: TaxRule[];
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;
  const { symbol, rate } = useCurrencyStore();
  const { taxRules: storeTaxRules, taxRulesLoaded } = useGlobalStore();
  const { cart, addToCart } = useCartStore();

  // Prefer live store after JS loads; fall back to SSR seed for JS-off / first HTML
  const taxRules = taxRulesLoaded ? storeTaxRules : (initialTaxRules ?? []);
  const taxRulesReady = taxRulesLoaded || initialTaxRules !== undefined;
  const taxRate = taxRulesReady
    ? resolveTaxRate(taxRules, product.category_id)
    : null;

  const isPriceAvailable =
    product.min_offered_price !== undefined &&
    product.min_offered_price !== null;

  const basePrice = Number(product.base_price || 0);
  const salePriceRaw =
    product.sale_price !== undefined && product.sale_price !== null
      ? Number(product.sale_price)
      : null;
  const offeredPrice = isPriceAvailable
    ? Number(product.min_offered_price)
    : null;

  // Catalog sale: same fields used by flash sale / sale_only filter
  const hasCatalogSale =
    salePriceRaw !== null &&
    !Number.isNaN(salePriceRaw) &&
    basePrice > 0 &&
    salePriceRaw < basePrice;

  const discountValue = Number(product.discount_value);
  const discountType = (product.discount_type || "").toLowerCase();
  const hasDiscountMeta =
    product.discount_value != null &&
    !Number.isNaN(discountValue) &&
    discountValue > 0;

  /**
   * Payable price:
   * - Always need a country offer (min_offered_price) to sell
   * - On catalog sale, take the better of sale_price and country offer
   *   so we never ignore sale_price (previous bug: only min_offered + reverse %)
   */
  let currentPrice = 0;
  let originalPrice: number | null = null;

  if (isPriceAvailable && offeredPrice != null && !Number.isNaN(offeredPrice)) {
    if (hasCatalogSale) {
      currentPrice = Math.min(offeredPrice, salePriceRaw!);
      originalPrice = basePrice > currentPrice ? basePrice : null;
    } else {
      currentPrice = offeredPrice;

      // Discount-only sales (no sale_price): recover list price from discount meta
      if (hasDiscountMeta) {
        switch (discountType) {
          case "percentage":
          case "bulk":
            if (discountValue < 100) {
              originalPrice = currentPrice / (1 - discountValue / 100);
            }
            break;
          case "fixed":
            originalPrice = currentPrice + discountValue;
            break;
          default:
            if (basePrice > currentPrice) originalPrice = basePrice;
        }
      } else if (basePrice > currentPrice) {
        originalPrice = basePrice;
      }
    }
  }

  if (originalPrice != null) {
    originalPrice = Number(originalPrice.toFixed(2));
    if (originalPrice <= currentPrice) originalPrice = null;
  }

  // Admin/catalog prices are net — VAT once tax rules load (category → global → 21%)
  // Match flash sale: VAT the base first, then apply % / fixed on that
  if (
    taxRate != null &&
    currentPrice > 0 &&
    hasDiscountMeta &&
    basePrice > 0 &&
    (discountType === "fixed" ||
      ((discountType === "percentage" || discountType === "bulk") &&
        discountValue < 100))
  ) {
    const baseWithTax = Number((basePrice * (1 + taxRate)).toFixed(2));
    originalPrice = baseWithTax;
    currentPrice =
      discountType === "fixed"
        ? Number(Math.max(0, baseWithTax - discountValue).toFixed(2))
        : Number((baseWithTax * (1 - discountValue / 100)).toFixed(2));
  } else {
    if (taxRate != null && currentPrice > 0) {
      currentPrice = Number((currentPrice * (1 + taxRate)).toFixed(2));
    }
    if (taxRate != null && originalPrice != null) {
      originalPrice = Number((originalPrice * (1 + taxRate)).toFixed(2));
    }
  }

  const offerOnly = Boolean(product.offer_only && product.offer_badge);
  const offerAmount = Number(product.offer_amount_value);
  const offerAmountType = product.offer_amount_type || "";

  // Offer-only simple discounts can change the unit price. Catalog-sale
  // products keep the standard product price; the new offer is shown as a badge.
  if (offerOnly && taxRate != null && currentPrice > 0) {
    const regularPrice = currentPrice;
    if (
      product.offer_rule_type === "simple" &&
      offerAmountType === "percentage" &&
      offerAmount > 0 &&
      offerAmount < 100
    ) {
      originalPrice = regularPrice;
      currentPrice = Number((regularPrice * (1 - offerAmount / 100)).toFixed(2));
    } else if (
      product.offer_rule_type === "simple" &&
      offerAmountType === "fixed" &&
      offerAmount > 0
    ) {
      originalPrice = regularPrice;
      currentPrice = Number(Math.max(0, regularPrice - offerAmount).toFixed(2));
    } else if (
      product.offer_rule_type === "simple" &&
      offerAmountType === "sale_price" &&
      offerAmount > 0 &&
      offerAmount < regularPrice
    ) {
      originalPrice = regularPrice;
      currentPrice = Number(offerAmount.toFixed(2));
    }
  }

  const priceReady = taxRate != null;

  const rawSave =
    originalPrice && originalPrice > currentPrice
      ? originalPrice - currentPrice
      : 0;
  const hasSale = Boolean(originalPrice && originalPrice > currentPrice);

  const highlights = product?.highlights || [];
  const [pendingQty, setPendingQty] = useState(1);
  const images =
    product.images && product?.images?.length > 0
      ? product.images.map((img: any) => img.url)
      : ["/assets/spices/spices-1.png"];

  const categorySlug =
    product.category_slug ||
    category
      .replace(/&/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .toLowerCase();

  const numericRating =
    Number(product?.rating ?? (product as any)?.avg_rating ?? 0) || 0;
  const filledStars = Math.round(Math.max(0, Math.min(5, numericRating)));
  const displayedRating = numericRating > 0 ? numericRating.toFixed(1) : "0";
  const displayedReviews =
    Number(product?.reviews ?? (product as any)?.reviewCount ?? 0) || 0;
  const stockCount = Number((product as any)?.total_available_stock || 0);
  const productSku = String((product as any)?.sku || "").trim();

  // How many more units can still be added for this product
  const cartQty =
    cart.find((i) => i.id.toString() === product.id.toString())?.quantity || 0;
  const maxCanAdd = Math.max(0, stockCount - cartQty);

  // If cart filled up, keep the qty picker within what is left
  useEffect(() => {
    if (maxCanAdd > 0 && pendingQty > maxCanAdd) {
      setPendingQty(maxCanAdd);
    }
  }, [maxCanAdd, pendingQty]);

  // Subtitle from origin only (Phase 1 — no new DB fields)
  const subtitle = product.country_of_origin
    ? `From ${product.country_of_origin}`
    : null;
  const brandName = String(product.brand_name || "").trim() || null;

  // Quality chip: only show product.badge when it is not a sale label
  const qualityChip =
    product.badge && !/%|OFF/i.test(product.badge) ? product.badge : null;

  // Meta chips under ratings (wraps on mobile)
  const metaChips = [
    product.weight ? String(product.weight) : null,
    product.country_of_origin || null,
    qualityChip,
    productSku || null,
  ].filter(Boolean) as string[];

  const addConfiguredQuantity = (e: React.MouseEvent<HTMLElement>) => {
    if (!priceReady) return;
    if (maxCanAdd < 1) return;
    const quantityToAdd = Math.min(Math.max(1, pendingQty), maxCanAdd);
    addToCart(
      {
        id: product.id,
        title: product.name,
        // Offer-only simple prices are display-only; cart applies the rule once
        base_price: Number(
          offerOnly ? originalPrice || currentPrice || 0 : currentPrice || 0,
        ),
        oldPrice: Number(originalPrice || 0),
        discount_value: Number(product.discount_value || 0),
        discount_type: product.discount_type,
        image: images[0] || "/images/placeholder.png",
        slug: product.slug,
        category_slug: product.category_slug,
        subcategory_slug: product.subcategory_slug,
        category_id: product.category_id,
        promo_code: product.promo_code,
        stock: stockCount,
      },
      isLoggedIn,
      {
        quantity: quantityToAdd,
        anchor: anchorFromClick(e),
      },
    );
    setPendingQty(1);
  };

  return (
    <div className="container mx-auto px-4 py-4 sm:px-6 sm:py-6">
      {/* Breadcrumbs — Home / Category / Product */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#6A7282] sm:mb-7 sm:text-sm"
      >
        <Link href="/" className="hover:underline">
          Home
        </Link>
        <span>/</span>
        <Link href={`/${categorySlug}`} className="hover:underline">
          {category}
        </Link>

        {product.subcategory_name && product.subcategory_slug ? (
          <>
            <span>/</span>
            <Link
              href={`/${categorySlug}/${product.subcategory_slug}`}
              className="hover:underline"
            >
              {product.subcategory_name}
            </Link>
          </>
        ) : null}

        <span>/</span>
        <span className="font-medium text-gray-900 wrap-break-word">
          {product.name}
        </span>
      </nav>

      {/* Figma: gallery left, details right, banners full-width under both */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,33.75rem)_minmax(0,1fr)] lg:gap-x-10 lg:gap-y-6 xl:gap-x-12">
        {/* Left — image gallery */}
        <div className="mx-auto w-full max-w-[33.75rem] min-w-0 lg:mx-0">
          <ProductImageGallery
            images={images}
            name={`${product.name}${product.weight ? ` ${product.weight}` : ""}`}
          />
        </div>

        {/* Right — product buy box (Figma order) */}
        <div className="min-w-0 space-y-3.5 sm:space-y-4" data-cart-anchor>
          <div className="space-y-1">
            <h1 className="text-[1.65rem] font-bold leading-tight text-[#1A1A1A] sm:text-3xl lg:text-[2.125rem]">
              {product.name}
              {product.weight ? ` ${product.weight}` : ""}
            </h1>
            {subtitle || brandName ? (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#6B7280] sm:text-[0.95rem]">
                {brandName ? (
                  <span>
                    Brand:{" "}
                    <span className="font-semibold text-[#1F2937]">
                      {brandName}
                    </span>
                  </span>
                ) : null}
                {brandName && subtitle ? <span aria-hidden>·</span> : null}
                {subtitle ? <span>{subtitle}</span> : null}
              </div>
            ) : null}
          </div>

          {/* Stars + "X / 5 Based on N reviews" */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5" aria-hidden>
              {Array(5)
                .fill(0)
                .map((_, i) => (
                  <Star
                    key={i}
                    size={15}
                    strokeWidth={1.5}
                    className={
                      i < filledStars ? "text-amber-400" : "text-gray-300"
                    }
                    fill={i < filledStars ? "currentColor" : "none"}
                  />
                ))}
            </div>
            <p className="text-xs text-[#4B5563] sm:text-sm">
              <span className="font-semibold text-[#1F2937]">
                {displayedRating} / 5
              </span>
              <span className="mx-1 text-gray-400">Based on</span>
              {displayedReviews}{" "}
              {displayedReviews === 1 ? "review" : "reviews"}
            </p>
          </div>

          {/* Chips: weight · origin · quality · SKU */}
          {metaChips.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {metaChips.map((chip) => (
                <span
                  key={chip}
                  className="inline-flex max-w-full items-center rounded-md bg-[#F3F4F6] px-3 py-1.5 text-xs font-medium text-[#374151] sm:text-sm"
                >
                  <span className="truncate">{chip}</span>
                </span>
              ))}
            </div>
          ) : null}

          {/* Stock — green "In stock" pill + gray ships text (Figma) */}
          {isPriceAvailable ? (
            stockCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E8F8EE] px-2.5 py-1 font-semibold text-[#15803D]">
                  <Check size={14} strokeWidth={2.5} />
                  In stock
                </span>
                <span className="text-[#6B7280]">Ships within 24 hours</span>
              </div>
            ) : (
              <div className="inline-flex w-fit items-center rounded-md bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 sm:text-sm">
                Out of stock
              </div>
            )
          ) : null}

          {/* Buy box: light gray border from price → qty/Add to Cart (Figma) */}
          {isPriceAvailable ? (
            <div className="space-y-3 rounded-xl border border-[#E5E7EB] p-3.5 sm:space-y-4 sm:p-4">
              {/* Price row — dark brown-orange price, red strike, solid red You save */}
              {!priceReady ? (
                <span
                  className="inline-block h-10 w-40 animate-pulse rounded bg-orange-100"
                  aria-hidden
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="text-[2rem] font-extrabold leading-none text-[#A85400] sm:text-[2.5rem]">
                      {symbol}
                      {(currentPrice * rate).toFixed(2)}
                    </span>
                    <span className="text-sm font-medium text-[#8B5E3C] sm:text-base">
                      (incl. VAT)
                    </span>
                    {hasSale && originalPrice ? (
                      <span className="text-lg font-semibold text-[#EF4444] line-through sm:text-xl">
                        {symbol}
                        {(originalPrice * rate).toFixed(2)}
                      </span>
                    ) : null}
                  </div>
                  {hasSale && rawSave > 0 ? (
                    <span className="ml-auto inline-flex shrink-0 items-center rounded-md bg-[#EF4444] px-3 py-1.5 text-xs font-bold text-white sm:text-sm">
                      You save {symbol}
                      {(rawSave * rate).toFixed(2)}
                    </span>
                  ) : null}
                </div>
              )}

              {product.offer_badge ? (
                <div className="rounded-lg border border-[#FECACA] bg-[#FFF1F2] px-3 py-2">
                  <span className="inline-flex items-center rounded-md bg-[#EF4444] px-2.5 py-1 text-xs font-bold text-white sm:text-sm">
                    {product.offer_badge}
                  </span>
                  {product.offer_rule_type &&
                  product.offer_rule_type !== "simple" ? (
                    <p className="mt-1.5 text-xs leading-5 text-[#374151] sm:text-sm">
                      {product.offer_hint ||
                        "The price above is for 1 item. The extra offer is added in the cart."}
                    </p>
                  ) : null}
                  {product.offer_rule_type === "bundle" &&
                  Array.isArray(product.offer_bundle_products) &&
                  product.offer_bundle_products.length > 0 ? (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-[#1A1A1A] sm:text-sm">
                        This product is in a bundle
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#374151] sm:text-sm">
                        {product.offer_bundle_products.map((item) => (
                          <li key={item.id}>
                            {item.id === product.id ? (
                              <span>
                                {item.name}{" "}
                                <span className="text-[#6B7280]">(this product)</span>
                              </span>
                            ) : (
                              <Link
                                href={item.path}
                                className="text-[#B91C1C] underline"
                              >
                                {item.name}
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-xs text-[#374151] sm:text-sm">
                        Buy all of these together to get the deal.
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Pack size — Phase 1: current weight only */}
              {product.weight ? (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#1A1A1A]">
                    Pack size
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center rounded-lg border-2 border-[#F18A00] bg-[#FFF4E8] px-3.5 py-2 text-xs font-semibold text-[#1A1A1A] sm:text-sm">
                      {product.weight} per unit
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Quantity + Add to Cart on one row */}
              <div className="notranslate space-y-2" translate="no">
                <p className="text-sm font-semibold text-[#1A1A1A]">Quantity</p>
                <div className="flex min-w-0 flex-wrap items-stretch gap-2.5 sm:gap-3">
                  <div className="inline-flex h-12 shrink-0 items-stretch overflow-hidden rounded-lg border border-gray-300 bg-[#F3F4F6] sm:h-[52px]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${product.name}`}
                      onClick={() =>
                        setPendingQty((prev) => Math.max(1, prev - 1))
                      }
                      disabled={pendingQty <= 1}
                      className="flex h-full w-11 shrink-0 cursor-pointer select-none items-center justify-center text-lg font-medium text-stone-700 transition hover:bg-gray-200 active:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-40 sm:w-12"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, maxCanAdd)}
                      step={1}
                      inputMode="numeric"
                      aria-label={`Quantity of ${product.name}`}
                      value={pendingQty}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "" || raw.includes(".") || raw.includes(",")) return;
                        const value = Math.floor(Number(raw));
                        if (!Number.isFinite(value) || value < 1) return;
                        // Keep typed qty within remaining stock
                        setPendingQty(
                          maxCanAdd > 0 ? Math.min(value, maxCanAdd) : 1,
                        );
                      }}
                      className="h-full w-12 shrink-0 border-x border-gray-300 bg-white text-center text-sm font-semibold text-stone-900 outline-none [appearance:textfield] sm:w-14 sm:text-base [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${product.name}`}
                      onClick={() =>
                        setPendingQty((prev) =>
                          maxCanAdd > 0 ? Math.min(prev + 1, maxCanAdd) : prev,
                        )
                      }
                      disabled={maxCanAdd < 1 || pendingQty >= maxCanAdd}
                      className="flex h-full w-11 shrink-0 cursor-pointer select-none items-center justify-center text-lg font-medium text-stone-700 transition hover:bg-gray-200 active:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-40 sm:w-12"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={`Add ${pendingQty} ${product.name} to cart`}
                    onClick={addConfiguredQuantity}
                    disabled={!priceReady || maxCanAdd < 1}
                    className="inline-flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#F18A00] px-4 text-sm font-bold text-white transition hover:bg-[#e07d00] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:h-[52px] sm:text-base"
                  >
                    <ShoppingCart className="h-5 w-5 shrink-0" />
                    Add to Cart
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-800 sm:p-4">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-semibold">Pricing Unavailable</p>
                <p className="mt-0.5 text-xs text-amber-700/90">
                  The product price is not available for this country.
                </p>
              </div>
            </div>
          )}

          {/* Checkout stays outside the buy box */}
          {isPriceAvailable ? (
            <button
              type="button"
              onClick={(e) => {
                if (!priceReady) return;
                addConfiguredQuantity(e);
                router.push("/checkout");
              }}
              disabled={!priceReady}
              className="notranslate inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-[#1A1A1A] text-sm font-bold text-white transition hover:bg-black active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:h-[52px] sm:text-base"
              translate="no"
            >
              Checkout Now
            </button>
          ) : null}

          {highlights.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 border-t border-gray-100 pt-3 sm:grid-cols-2">
              {highlights.map((item: any, idx: any) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 text-sm text-gray-700"
                >
                  <Check size={16} className="shrink-0 text-green-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Full-width row under image + buy box — side-by-side like Figma */}
        <div className="col-span-full">
          <HelpAndShippingBanners />
        </div>
      </div>

      {/* Sections + nutrition come from store_products.info_sections / nutrition (already cleaned in the query) */}
      <ProductInfoSection
        productName={product.name}
        description={product.description}
        healthBenefits={product.health_benefits}
        weight={product.weight}
        sections={product.info_sections ?? null}
        nutrition={product.nutrition ?? null}
      />
    </div>
  );
}
