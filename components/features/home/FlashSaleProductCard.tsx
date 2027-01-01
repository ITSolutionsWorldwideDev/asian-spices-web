//  components/layout/home/Flash_Sale_Product_Card.tsx

"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "react-feather";
import { useCartStore } from "@/store/useCartStore";
import { useSession } from "next-auth/react";
import { getProductPath } from "@/lib/catalog/product-path";
import { stripHtml } from "@/lib/seo/product-metadata";
import { resolveTaxRate } from "@/lib/commerce/tax";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { useFlashSaleProductsQuery } from "@/tanstack-queries/products";
import { anchorFromClick } from "@/lib/cart-toast-anchor";
import { Tag } from "lucide-react";
import CartPlusIcon from "@/components/ui/CartPlusIcon";

import Flash_Sale_Hover_product_Card from "./FlashSaleHoverProductCard";
import type { TaxRule } from "@/types/location";

// Real local image — used when a sale product has no media linked in the DB
const FALLBACK_IMAGE =
  "/assets/home/premium_collection/8a94a27bd306859ae9b600c037a4132590040eeb.jpg";

/** Build a usable image URL for flash-sale cards (absolute, root-relative, or hot_sale file). */
function resolveFlashSaleImage(image?: string | null) {
  if (!image) return FALLBACK_IMAGE;
  if (image.startsWith("http") || image.startsWith("/")) return image;
  return `/assets/home/hot_sale/${image}`;
}

type FlashSaleProductCardProps = {
  onLoad?: (count: number) => void;
  initialProducts?: any[];
  /** Server-fetched rules — used until the global store finishes loading */
  initialTaxRules?: TaxRule[];
};

export default function FlashSaleProductCard({
  onLoad,
  initialProducts = [],
  initialTaxRules,
}: FlashSaleProductCardProps) {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [qtyByProduct, setQtyByProduct] = useState<Record<string, number>>({});
  const sliderRef = useRef<HTMLDivElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const {
    data: rawProducts = [],
    isLoading: loading,
    isError,
  } = useFlashSaleProductsQuery(initialProducts);

  const handleMouseEnterCard = (id: any) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover)").matches
    ) {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = setTimeout(() => {
        setHoveredId(id);
      }, 150);
    }
  };

  const handleMouseLeaveCard = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHoveredId(null);
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;
  const { addToCart } = useCartStore();
  const { taxRules: storeTaxRules, taxRulesLoaded } = useGlobalStore();
  const { symbol, rate } = useCurrencyStore();
  // Prefer store once loaded; otherwise use SSR seed (no pricing-logic change)
  const taxRules = taxRulesLoaded ? storeTaxRules : (initialTaxRules ?? []);
  const taxRulesReady = taxRulesLoaded || initialTaxRules !== undefined;

  const getPickQty = (productId: string) => qtyByProduct[productId] ?? 1;

  const setPickQty = (productId: string, qty: number) => {
    setQtyByProduct((prev) => ({
      ...prev,
      // Whole numbers only
      [productId]: Math.max(1, Math.floor(Number(qty)) || 1),
    }));
  };

  // Same mapping as before — only the fetch moved to TanStack Query
  const products = useMemo(() => {
    return rawProducts.map((p: any) => {
      const basePrice = Number(p.base_price) || 0;
      const hasSalePrice =
        p.sale_price !== undefined &&
        p.sale_price !== null &&
        p.sale_price !== "" &&
        !Number.isNaN(Number(p.sale_price));
      const salePriceFromDb = hasSalePrice ? Number(p.sale_price) : 0;
      const discountValue = Number(p.discount_value);
      const dtype = (p.discount_type || "").toLowerCase();

      let offBadge = "HOT DEAL";
      if (p.offer_badge) {
        offBadge = String(p.offer_badge);
      } else if (dtype === "percentage" || dtype === "bulk") {
        if (!Number.isNaN(discountValue) && discountValue > 0) {
          offBadge =
            discountValue >= 50 ? "HOT DEAL" : `${discountValue}% OFF`;
        }
      } else if (
        dtype === "fixed" &&
        !Number.isNaN(discountValue) &&
        discountValue > 0
      ) {
        offBadge = `€${discountValue} OFF`;
      }

      return {
        id: p.id,
        title: p.name,
        weight: p.weight ? String(p.weight).trim() : null,
        image: resolveFlashSaleImage(p.image),
        oldPrice: basePrice,
        sale_price: salePriceFromDb,
        discount_type: p.discount_type,
        discount_value: p.discount_value,
        off: offBadge,
        offer_only: !!p.offer_only,
        offer_badge: p.offer_badge || null,
        offer_hint: p.offer_hint || null,
        offer_rule_type: p.offer_rule_type || null,
        offer_amount_type: p.offer_amount_type || null,
        offer_amount_value:
          p.offer_amount_value != null ? Number(p.offer_amount_value) : null,
        total_available_stock: p.total_available_stock,
        description: stripHtml(p.description || ""),
        // Highlights/benefits can contain HTML — strip so hover tags show plain text
        qualities: Array.isArray(p.highlights) && p.highlights.length
          ? p.highlights.map((h: unknown) => stripHtml(String(h))).filter(Boolean)
          : p.health_benefits
            ? [stripHtml(String(p.health_benefits))].filter(Boolean)
            : [],
        rating: Number(p.avg_rating) || 0,
        reviews: Number(p.reviews) || 0,
        seller_name: p.seller_name || null,
        slug: p.slug,
        category_slug: p.category_slug,
        subcategory_slug: p.subcategory_slug,
        category_id: p.category_id,
        promo_code: p.promo_code,
      };
    });
  }, [rawProducts]);

  useEffect(() => {
    if (loading) return;
    if (isError) {
      console.error("Failed downloading slider collection layout");
      onLoad?.(0);
      return;
    }
    onLoad?.(products.length);
  }, [loading, isError, products.length, onLoad]);

  const scroll = (direction: "left" | "right") => {
    if (sliderRef.current) {
      const el = sliderRef.current;
      const { scrollLeft, clientWidth, scrollWidth } = el;
      const maxScroll = Math.max(0, scrollWidth - clientWidth);
      const scrollTo =
        direction === "left"
          ? Math.max(0, scrollLeft - clientWidth)
          : Math.min(maxScroll, scrollLeft + clientWidth);
      el.scrollTo({ left: scrollTo, behavior: "smooth" });
    }
  };

  if (loading || products.length === 0) return null;

  return (
    <div className="group relative w-full min-w-0">
      {/* Slider Controls — hidden on mobile so cards are not compressed or covered */}
      <button
        type="button"
        aria-label="Previous deals"
        onClick={() => {
          handleMouseLeaveCard();
          scroll("left");
        }}
        onMouseEnter={handleMouseLeaveCard}
        className="absolute left-0 top-1/2 z-[70] hidden sm:flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center -translate-y-1/2 rounded-full border border-gray-100 bg-black text-white opacity-100 shadow-md transition active:scale-95 sm:left-1 md:left-0 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        aria-label="Next deals"
        onClick={() => {
          handleMouseLeaveCard();
          scroll("right");
        }}
        onMouseEnter={handleMouseLeaveCard}
        className="absolute right-0 top-1/2 z-[70] hidden sm:flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center -translate-y-1/2 rounded-full border border-gray-100 bg-black text-white opacity-100 shadow-md transition active:scale-95 sm:right-1 md:right-0 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
      >
        <ChevronRight size={20} />
      </button>

      {/* Horizontal Scroll Box */}
      <div
        ref={sliderRef}
        onScroll={handleMouseLeaveCard}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-3 py-3 scrollbar-hide sm:gap-4 sm:px-10 sm:py-4 md:gap-6 md:px-12"
        style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
      >
        {products.map((item, index) => {
          const pickQty = getPickQty(String(item.id));
          const productHref = getProductPath(item);

          // Wait for tax rules so prices don't flash from net → VAT-inclusive
          const taxRate = taxRulesReady
            ? resolveTaxRate(taxRules, item.category_id)
            : null;
          const netBase = Number(item.oldPrice || 0);
          const baseWithTax =
            taxRate == null
              ? null
              : Number((netBase * (1 + taxRate)).toFixed(2));

          const dtype = (item.discount_type || "").toLowerCase();
          const discountValue = Number(item.discount_value);
          const saleFromDb = Number(item.sale_price || 0);
          const hasDiscountMeta =
            !Number.isNaN(discountValue) && discountValue > 0;

          let realPrice: number | null = baseWithTax;
          let greenDbSale = 0;
          const offerAmount = Number(item.offer_amount_value);
          const offerAmountType = item.offer_amount_type || "";

          if (baseWithTax != null) {
            if (item.offer_only) {
              if (
                item.offer_rule_type === "simple" &&
                offerAmountType === "percentage" &&
                offerAmount > 0 &&
                offerAmount < 100
              ) {
                realPrice = Number(
                  (baseWithTax * (1 - offerAmount / 100)).toFixed(2),
                );
              } else if (
                item.offer_rule_type === "simple" &&
                offerAmountType === "fixed" &&
                offerAmount > 0
              ) {
                realPrice = Number(
                  Math.max(0, baseWithTax - offerAmount).toFixed(2),
                );
              } else if (
                item.offer_rule_type === "simple" &&
                offerAmountType === "sale_price" &&
                offerAmount > 0 &&
                offerAmount < baseWithTax
              ) {
                // Rule sale prices apply to the VAT-inclusive cart price
                realPrice = Number(offerAmount.toFixed(2));
              }
            } else if (
              hasDiscountMeta &&
              (dtype === "percentage" || dtype === "bulk") &&
              discountValue < 100
            ) {
              realPrice = Number(
                (baseWithTax * (1 - discountValue / 100)).toFixed(2),
              );
            } else if (hasDiscountMeta && dtype === "fixed") {
              realPrice = Number(
                Math.max(0, baseWithTax - discountValue).toFixed(2),
              );
            } else if (
              saleFromDb > 0 &&
              netBase > 0 &&
              saleFromDb < netBase &&
              taxRate != null
            ) {
              realPrice = Number((saleFromDb * (1 + taxRate)).toFixed(2));
            }
            // Green = exact sale amount (base − sale)
            if (realPrice != null && realPrice < baseWithTax) {
              greenDbSale = Number((baseWithTax - realPrice).toFixed(2));
            }
          }

          let badgeText = item.off;
          if (item.offer_badge) {
            badgeText = item.offer_badge;
            if (
              item.offer_only &&
              offerAmountType === "fixed" &&
              offerAmount > 0
            ) {
              const converted = offerAmount * rate;
              const formatted =
                converted % 1 === 0
                  ? converted.toFixed(0)
                  : converted.toFixed(2);
              badgeText = `${symbol}${formatted} OFF`;
            }
          } else if (dtype === "fixed" && hasDiscountMeta) {
            const converted = discountValue * rate;
            const formatted =
              converted % 1 === 0
                ? converted.toFixed(0)
                : converted.toFixed(2);
            badgeText = `${symbol}${formatted} OFF`;
          }

          const displayItem = {
            ...item,
            off: badgeText,
            base_price: realPrice ?? 0,
            oldPrice: baseWithTax ?? 0,
            save:
              greenDbSale > 0
                ? `${symbol}${(greenDbSale * rate).toFixed(2)}`
                : "",
          };

          return (
            <div
              key={item.id}
              className="relative w-[280px] sm:w-[300px] flex-shrink-0 snap-start rounded-2xl border border-gray-50 bg-white p-4 text-black shadow-lg flex flex-col justify-between sm:p-5"
              onMouseLeave={handleMouseLeaveCard}
            >
              <div className="relative flex flex-col flex-1">
                {/* Badges Container */}
                <div className="absolute left-2.5 top-2.5 z-20 pointer-events-none sm:left-4 sm:top-4">
                  {badgeText && (
                    <span
                      className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm flex items-center sm:px-2.5 sm:py-1 sm:text-xs"
                      title={item.offer_hint || badgeText}
                    >
                      <Tag className="mr-1 w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      <span>{badgeText}</span>
                    </span>
                  )}
                </div>

                {/* Clickable Upper Area Link */}
                <Link
                  href={productHref}
                  className="flex flex-col flex-1 block group cursor-pointer"
                  onMouseEnter={() => handleMouseEnterCard(item.id)}
                >
                  <div className="relative block h-48 w-full overflow-hidden rounded-xl bg-gray-50 sm:h-52">
                    <Image
                      src={resolveFlashSaleImage(item.image)}
                      alt={item.weight ? `${item.title} ${item.weight}` : item.title}
                      fill
                      sizes="(max-width: 640px) 280px, 300px"
                      className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                      priority={index < 2}
                    />
                  </div>

                  <div className="mt-3 sm:mt-4">
                    <h3 className="text-sm font-semibold text-gray-800 group-hover:text-orange-600 line-clamp-2 min-h-[2.5rem] sm:text-base sm:min-h-[2.75rem] transition-colors">
                      {item.title}
                      {item.weight &&
                      !item.title
                        .toLowerCase()
                        .includes(String(item.weight).toLowerCase().trim())
                        ? ` ${item.weight}`
                        : ""}
                    </h3>
                  </div>

                  <div className="mt-2 flex items-baseline gap-2 min-h-[1.75rem]">
                    {realPrice == null || baseWithTax == null ? (
                      <span
                        className="inline-block h-6 w-28 animate-pulse rounded bg-orange-100"
                        aria-hidden
                      />
                    ) : (
                      <>
                        <span className="text-lg font-bold text-orange-500 sm:text-xl">
                          {symbol}
                          {(realPrice * rate).toFixed(2)}
                        </span>
                        {baseWithTax > realPrice && (
                          <span className="text-xs font-medium text-gray-400 line-through sm:text-sm">
                            {symbol}
                            {(baseWithTax * rate).toFixed(2)}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="mt-1 flex min-h-[1.375rem] items-center">
                    {realPrice != null && greenDbSale > 0 ? (
                      <p className="flex w-fit items-center rounded-md bg-green-50/70 px-2 py-0.5 text-xs font-semibold text-green-600">
                        You save {symbol}
                        {(greenDbSale * rate).toFixed(2)}
                      </p>
                    ) : null}
                  </div>
                </Link>
              </div>

              <div
                className="notranslate mt-4 pt-1 flex min-w-0 items-stretch gap-2"
                translate="no"
              >
                <div className="inline-flex h-11 shrink-0 items-stretch overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${item.title}`}
                    onClick={() => setPickQty(String(item.id), pickQty - 1)}
                    disabled={pickQty <= 1}
                    className="h-full w-8 sm:w-9 shrink-0 flex items-center justify-center bg-gray-100 text-base font-medium text-stone-700 transition hover:bg-gray-200 active:bg-gray-300 disabled:opacity-40 disabled:cursor-not-allowed select-none cursor-pointer"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    aria-label={`Quantity of ${item.title}`}
                    value={pickQty}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "" || raw.includes(".") || raw.includes(",")) return;
                      const value = Math.floor(Number(raw));
                      if (!Number.isFinite(value) || value < 1) return;
                      setPickQty(String(item.id), value);
                    }}
                    className="h-full w-8 sm:w-9 shrink-0 border-x border-gray-200 bg-white text-center text-sm font-semibold text-stone-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${item.title}`}
                    onClick={() => setPickQty(String(item.id), pickQty + 1)}
                    className="h-full w-8 sm:w-9 shrink-0 flex items-center justify-center bg-gray-100 text-base font-medium text-stone-700 transition hover:bg-gray-200 active:bg-gray-300 select-none cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={`Add ${pickQty} ${item.title} to cart`}
                  className="cursor-pointer shrink-0 h-11 w-14 sm:h-12 sm:w-16 rounded-xl bg-[#FE8C00] hover:bg-[#e57e00] text-white flex items-center justify-center transition active:scale-[0.96] shadow-xs hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
                  onClick={(e) => {
                    if (realPrice == null || baseWithTax == null) return;
                    addToCart(
                      {
                        id: item.id,
                        title: item.title,
                        // Offer-only cards keep the original VAT price; cart/checkout apply the rule once
                        base_price: item.offer_only ? baseWithTax : realPrice,
                        oldPrice: baseWithTax,
                        discount_value: Number(item.discount_value || 0),
                        discount_type: item.discount_type,
                        image: item.image,
                        slug: item.slug,
                        category_slug: item.category_slug,
                        subcategory_slug: item.subcategory_slug,
                        category_id: item.category_id,
                        promo_code: item.promo_code,
                        stock: Number(
                          (item as any).total_available_stock || 0,
                        ),
                      },
                      isLoggedIn,
                      {
                        quantity: pickQty,
                        anchor: anchorFromClick(e),
                      },
                    );
                    setPickQty(String(item.id), 1);
                  }}
                  disabled={realPrice == null}
                >
                  <CartPlusIcon className="h-5.5 w-auto sm:h-6 shrink-0" />
                </button>
              </div>

              {hoveredId === item.id && (
                <div
                  className="absolute -left-2 -right-2 -top-2 z-50 hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-2xl md:block md:min-w-[320px] lg:min-w-[340px]"
                  onMouseLeave={handleMouseLeaveCard}
                >
                  <Flash_Sale_Hover_product_Card
                    item={displayItem}
                    setHoveredId={setHoveredId}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
/* "use client";
import { useState } from "react";
import Image from "next/image";
import Flash_Sale_Hover_product_Card from "./FlashSaleHoverProductCard";
import { TfiTimer } from "react-icons/tfi";

interface FlashSaleProduct {
  id: number;
  title: string;
  image: string;
  base_price: number;
  oldPrice: number;
  off: string;
  left: number;
  save: string;
  description: string;
  qualities: string[];
  rating: number;
  rating_percentage: string;
}

const FlashSaleProductCard = () => {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const FalshSaleProducts: FlashSaleProduct[] = [
    {
      id: 1,
      title: "Premium Saffron",
      image: "6a6c5e09b8f76078ff74a389fb2e9d49eb1a02b9.jpg",
      base_price: 39.99,
      oldPrice: 69.99,
      off: "43% OFF",
      left: 12,
      save: "€30.00",
      description:
        "Premium saffron, known as the “king of spices” or “red gold,” is a rare and valuable spice harvested from the Crocus sativus flower requiring about 75,000 blossoms for just one pound. Its rich aroma and vibrant color make it a prized ingredient in gourmet dishes, traditional remedies for mood and digestion, and luxury skincare for its soothing and brightening effects.",
      qualities: [
        `Deep Red Threads`,
        `Intense Aroma`,
        `Hand-Harvested`,
        `Strong Coloring Power`,
        `Distinct Flavor`,
        `ISO Grade I Certified`,
      ],
      rating: 324,
      rating_percentage: "90%",
    },
    {
      id: 2,
      title: "Organic Garam Masala",
      image: "083782e31e411838bf8aa3bec2c2d18932e8e7c8.jpg",
      base_price: 14.99,
      oldPrice: 24.99,
      off: "43% OFF",
      left: 12,
      save: "€10.00",
      description:
        "Premium saffron, known as the “king of spices” or “red gold,” is a rare and valuable spice harvested from the Crocus sativus flower requiring about 75,000 blossoms for just one pound. Its rich aroma and vibrant color make it a prized ingredient in gourmet dishes, traditional remedies for mood and digestion, and luxury skincare for its soothing and brightening effects.",
      qualities: [
        `Deep Red Threads`,
        `Intense Aroma`,
        `Hand-Harvested`,
        `Strong Coloring Power`,
        `Distinct Flavor`,
        `ISO Grade I Certified`,
      ],
      rating: 324,
      rating_percentage: "90%",
    },
    {
      id: 3,
      title: "Star Anise Whole",
      image: "6618d6869cf24a597449d4b814eba26459cdc371.jpg",
      base_price: 11.99,
      oldPrice: 19.99,
      off: "43% OFF",
      left: 12,
      save: "€8.00",
      description:
        "Premium saffron, known as the “king of spices” or “red gold,” is a rare and valuable spice harvested from the Crocus sativus flower requiring about 75,000 blossoms for just one pound. Its rich aroma and vibrant color make it a prized ingredient in gourmet dishes, traditional remedies for mood and digestion, and luxury skincare for its soothing and brightening effects.",
      qualities: [
        `Deep Red Threads`,
        `Intense Aroma`,
        `Hand-Harvested`,
        `Strong Coloring Power`,
        `Distinct Flavor`,
        `ISO Grade I Certified`,
      ],
      rating: 324,
      rating_percentage: "90%",
    },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 ">
      {FalshSaleProducts.map((item) => (
        <div
          key={item.id}
          className="bg-white text-black rounded-2xl p-5 shadow-lg relative"
        >
    
          <div className="relative ">
            <span className="absolute z-20 top-3 left-3 bg-red-600 text-white text-xs px-2 py-1 rounded-full">
              {item.off}
            </span>
            <span className="absolute bottom-3 z-50 right-3 bg-white/90 text-black text-xs px-2 py-1 rounded-full">
              only {item.left} left!
            </span>

            <div
              className="relative h-48 w-full overflow-hidden rounded-xl bg-gray-50 cursor-pointer"
              onMouseEnter={() => setHoveredId(item.id)}
            >
              <Image
                src={`/assets/home/hot_sale/${item.image}`}
                alt={item.title}
                fill
                className="object-contain hover:scale-110"
              />
            </div>
          </div>

  
          <h3 className="mt-4 text-gray-500 text-lg">{item.title}</h3>

          <div className="mt-2 flex items-center gap-2">
            <span className="text-orange-500 text-xl font-bold">
              €{item.base_price}
            </span>
            <span className="text-gray-400 line-through text-sm">
              €{item.oldPrice}
            </span>
          </div>

          <p className="text-green-600 text-sm mt-1 flex items-center ">
            <TfiTimer className="mr-2" />
            You save {item.save}
          </p>

          <button className="mt-4 w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 rounded-xl transition cursor-pointer">
            Grab This Deal
          </button>

          <div
            className={`absolute -top-1/4 left-0  h-full   rounded-2xl transition-transform duration-300 ${
              hoveredId === item.id ? "translate-x-0" : "hidden"
            } z-50`}
          >
            {item && (
              <Flash_Sale_Hover_product_Card
                item={item}
                setHoveredId={setHoveredId}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default FlashSaleProductCard; */
