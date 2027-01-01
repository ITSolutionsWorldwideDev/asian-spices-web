"use client";

import Image from "next/image";
import Link from "next/link";
import { Tag } from "lucide-react";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import {
  bundleDealBadge,
  bundleProductPrice,
} from "@/lib/commerce/bundle-price";
import type { HomeBundleDeal } from "@/lib/commerce/home-bundles";
import type { TaxRule } from "@/types/location";

const FALLBACK_IMAGE =
  "/assets/home/premium_collection/8a94a27bd306859ae9b600c037a4132590040eeb.jpg";

function bundleImages(deal: HomeBundleDeal) {
  return deal.products.flatMap((product) => {
    const images = product.images.length
      ? product.images
      : [product.image || FALLBACK_IMAGE];
    return images.map((src) => ({
      src,
      name: product.name,
    }));
  });
}

export default function BundleDeals({
  initialBundles = [],
  initialTaxRules,
}: {
  initialBundles?: HomeBundleDeal[];
  initialTaxRules?: TaxRule[];
}) {
  const { symbol, rate = 1 } = useCurrencyStore();
  const { taxRules: storeTaxRules, taxRulesLoaded } = useGlobalStore();
  const taxRules = taxRulesLoaded ? storeTaxRules : (initialTaxRules ?? []);
  const taxRulesReady = taxRulesLoaded || initialTaxRules !== undefined;

  if (!initialBundles.length) return null;

  return (
    <section id="bundle-deals" className="mt-6 sm:mt-8">
      <div className="mb-4 text-center sm:mb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange-600">
          Bundle deals
        </p>
        <h2 className="mt-1 text-lg font-bold text-stone-900 sm:text-xl">
          Buy these products together
        </h2>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-2 sm:gap-5">
        {initialBundles.map((deal) => {
          const prices = deal.products.map((product) =>
            bundleProductPrice(product, taxRules, taxRulesReady),
          );
          const together =
            prices.every((price) => price != null)
              ? prices.reduce((sum, price) => sum + Number(price), 0)
              : null;
          const images = bundleImages(deal);
          const dealPrice =
            deal.deal_price != null ? Number(deal.deal_price) : null;
          const showTogetherStrike =
            together != null && dealPrice != null && together > dealPrice;

          return (
            <Link
              key={deal.id}
              href={`/bundle/${deal.id}`}
              aria-label={`View ${deal.name} bundle`}
              className="relative flex w-[280px] shrink-0 flex-col rounded-2xl border border-gray-50 bg-white p-4 text-black shadow-lg transition hover:shadow-xl sm:w-[300px] sm:p-5"
            >
              <div className="absolute left-2.5 top-2.5 z-20 pointer-events-none sm:left-4 sm:top-4">
                <span className="flex items-center rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm sm:px-2.5 sm:py-1 sm:text-xs">
                  <Tag className="mr-1 h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span>{bundleDealBadge(deal)}</span>
                </span>
              </div>

              <div
                className={`grid h-48 w-full gap-1 overflow-hidden rounded-xl bg-gray-50 sm:h-52 ${
                  images.length > 1 ? "grid-cols-2" : "grid-cols-1"
                }`}
              >
                {images.map((image, index) => (
                  <div
                    key={`${image.name}-${image.src}-${index}`}
                    className="relative block min-h-0 overflow-hidden bg-white"
                  >
                    <Image
                      src={image.src || FALLBACK_IMAGE}
                      alt={image.name}
                      fill
                      sizes="150px"
                      className="object-contain p-1.5"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-3 sm:mt-4">
                <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold text-gray-800 sm:min-h-[2.75rem] sm:text-base">
                  {deal.name}
                </h3>
                <p className="mt-0.5 line-clamp-2 min-h-[32px] text-xs text-gray-600">
                  {deal.products
                    .map((product) =>
                      product.weight
                        ? `${product.name} ${product.weight}`
                        : product.name,
                    )
                    .join(" + ")}
                </p>
              </div>

              <div className="mt-2 flex min-h-[1.75rem] items-baseline gap-2">
                {dealPrice != null ? (
                  <span className="text-lg font-bold text-orange-500 sm:text-xl">
                    {symbol}
                    {(dealPrice * rate).toFixed(2)}
                  </span>
                ) : together != null ? (
                  <span className="text-lg font-bold text-orange-500 sm:text-xl">
                    {symbol}
                    {(together * rate).toFixed(2)}
                  </span>
                ) : (
                  <span
                    className="inline-block h-6 w-16 animate-pulse rounded bg-orange-100"
                    aria-hidden
                  />
                )}
                {showTogetherStrike && together != null && (
                  <span className="text-xs font-medium text-gray-400 line-through sm:text-sm">
                    {symbol}
                    {(together * rate).toFixed(2)}
                  </span>
                )}
              </div>

              <div className="mt-1 flex min-h-[1.375rem] items-center">
                {together != null && !showTogetherStrike && (
                  <p className="text-xs text-gray-600">
                    Together {symbol}
                    {(together * rate).toFixed(2)}
                  </p>
                )}
                {showTogetherStrike && together != null && dealPrice != null && (
                  <p className="flex w-fit items-center rounded-md bg-green-50/70 px-2 py-0.5 text-xs font-semibold text-green-600">
                    You save {symbol}
                    {((together - dealPrice) * rate).toFixed(2)}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
