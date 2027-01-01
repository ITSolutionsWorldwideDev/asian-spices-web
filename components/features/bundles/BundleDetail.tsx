"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ShoppingCart, Tag } from "lucide-react";
import { useSession } from "next-auth/react";
import { useCartStore } from "@/store/useCartStore";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useToastStore } from "@/store/useToastStore";
import { anchorFromClick } from "@/lib/cart-toast-anchor";
import {
  bundleDealBadge,
  bundleProductPrice,
} from "@/lib/commerce/bundle-price";
import type { HomeBundleDeal } from "@/lib/commerce/home-bundles";
import type { TaxRule } from "@/types/location";
import { enqueueBundleSave } from "@/store/bundleCartQueue";
import type { CartItem } from "@/store/useCartStore";

const FALLBACK_IMAGE =
  "/assets/home/premium_collection/8a94a27bd306859ae9b600c037a4132590040eeb.jpg";

export default function BundleDetail({
  deal,
  initialTaxRules,
}: {
  deal: HomeBundleDeal;
  initialTaxRules?: TaxRule[];
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;
  const { symbol, rate = 1 } = useCurrencyStore();
  const { taxRules: storeTaxRules, taxRulesLoaded } = useGlobalStore();
  const { setCart } = useCartStore();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    router.prefetch("/checkout");
  }, [router]);

  const taxRules = taxRulesLoaded ? storeTaxRules : (initialTaxRules ?? []);
  const taxRulesReady = taxRulesLoaded || initialTaxRules !== undefined;

  const pricedProducts = useMemo(
    () =>
      deal.products.map((product) => ({
        product,
        price: bundleProductPrice(product, taxRules, taxRulesReady),
      })),
    [deal.products, taxRules, taxRulesReady],
  );

  const together = pricedProducts.every((item) => item.price != null)
    ? pricedProducts.reduce((sum, item) => sum + Number(item.price), 0)
    : null;
  const dealPrice = deal.deal_price != null ? Number(deal.deal_price) : null;
  const showTogetherStrike =
    together != null && dealPrice != null && together > dealPrice;
  const pricesReady = pricedProducts.every((item) => item.price != null);

  const images = deal.products.flatMap((product) => {
    const productImages = product.images.length
      ? product.images
      : [product.image || FALLBACK_IMAGE];
    return productImages.map((src) => ({
      src,
      name: product.name,
    }));
  });

  const addWholeBundle = async (
    event: React.MouseEvent<HTMLElement>,
    waitForSave = false,
  ) => {
    if (!pricesReady || adding) return false;
    setError("");

    const currentCart = useCartStore.getState().cart;
    for (const { product } of pricedProducts) {
      const inCart =
        currentCart.find((item) => item.id.toString() === product.id.toString())
          ?.quantity || 0;
      // Only block when catalog stock is known. A missing catalog row is not treated as zero here.
      if (product.stock != null && product.stock - inCart < 1) {
        setError(
          `${product.name} does not have enough stock to add this bundle.`,
        );
        return false;
      }
    }

    const previousCart = currentCart;
    const nextCart: CartItem[] = currentCart.map((item) => ({ ...item }));
    const prices: Record<string, number> = {};

    for (const { product, price } of pricedProducts) {
      const unitPrice = Number(price || 0);
      prices[product.id] = unitPrice;
      const existingIndex = nextCart.findIndex(
        (item) => item.id.toString() === product.id.toString(),
      );
      if (existingIndex >= 0) {
        nextCart[existingIndex] = {
          ...nextCart[existingIndex],
          quantity: nextCart[existingIndex].quantity + 1,
          ...(product.stock != null ? { stock: product.stock } : {}),
        };
      } else {
        nextCart.push({
          id: product.id,
          title: product.name,
          base_price: unitPrice,
          quantity: 1,
          discount_value: Number(product.discount_value || 0),
          discount_type: product.discount_type || undefined,
          image: product.image || FALLBACK_IMAGE,
          slug: product.slug,
          category_slug: product.category_slug || undefined,
          subcategory_slug: product.subcategory_slug || undefined,
          category_id: product.category_id || undefined,
          ...(product.stock != null ? { stock: product.stock } : {}),
        });
      }
    }

    setCart(nextCart);
    useToastStore.getState().show({
      variant: "added",
      title: "Bundle added to cart",
      subtitle: deal.products.map((product) => product.name).join(" + "),
      anchor: anchorFromClick(event),
    });

    if (!isLoggedIn) return true;

    const country = useGlobalStore.getState().selectedCountry || "NL";
    const save = enqueueBundleSave(async () => {
      const res = await fetch("/api/cart/bundle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bundle_id: deal.id,
          quantity: 1,
          country,
          prices,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "This bundle could not be added to the cart.");
      }
    });

    const finishSave = async () => {
      try {
        await save;
        return true;
      } catch (error) {
        setCart(previousCart);
        setError(
          error instanceof Error
            ? error.message
            : "This bundle could not be added to the cart.",
        );
        return false;
      }
    };

    if (!waitForSave) {
      void finishSave();
      return true;
    }

    setAdding(true);
    try {
      return await finishSave();
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="bg-white">
      <div className="container mx-auto px-4 py-4 sm:px-6 sm:py-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#6A7282] sm:mb-7 sm:text-sm"
        >
          <Link href="/" className="hover:underline">
            Home
          </Link>
          <span>/</span>
          <Link href="/#bundle-deals" className="hover:underline">
            Bundle deals
          </Link>
          <span>/</span>
          <span className="font-medium text-gray-900">{deal.name}</span>
        </nav>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,33.75rem)_minmax(0,1fr)] lg:gap-x-10">
          <div
            className={`grid gap-2 ${
              images.length > 1 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {images.map((image, index) => (
              <div
                key={`${image.name}-${image.src}-${index}`}
                className="relative aspect-square overflow-hidden rounded-2xl bg-gray-50"
              >
                <Image
                  src={image.src || FALLBACK_IMAGE}
                  alt={image.name}
                  fill
                  sizes="(max-width: 1024px) 50vw, 270px"
                  className="object-contain p-3"
                />
              </div>
            ))}
          </div>

          <div className="min-w-0 space-y-4" data-cart-anchor>
            <span className="inline-flex items-center rounded-full bg-red-500 px-2.5 py-1 text-xs font-bold text-white">
              <Tag className="mr-1 h-3.5 w-3.5" />
              {bundleDealBadge(deal)}
            </span>

            <div>
              <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">
                {deal.name}
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Buy all of these products together to get the bundle deal.
              </p>
            </div>

            <div className="flex items-baseline gap-2">
              {dealPrice != null ? (
                <span className="text-2xl font-bold text-orange-500">
                  {symbol}
                  {(dealPrice * rate).toFixed(2)}
                </span>
              ) : together != null ? (
                <span className="text-2xl font-bold text-orange-500">
                  {symbol}
                  {(together * rate).toFixed(2)}
                </span>
              ) : (
                <span className="inline-block h-7 w-20 animate-pulse rounded bg-orange-100" />
              )}
              {showTogetherStrike && together != null && (
                <span className="text-sm font-medium text-gray-400 line-through">
                  {symbol}
                  {(together * rate).toFixed(2)}
                </span>
              )}
            </div>

            {together != null && !showTogetherStrike && (
              <p className="text-sm text-gray-600">
                Together {symbol}
                {(together * rate).toFixed(2)}
              </p>
            )}
            {showTogetherStrike && together != null && dealPrice != null && (
              <p className="flex w-fit items-center rounded-md bg-green-50/70 px-2 py-0.5 text-sm font-semibold text-green-600">
                You save {symbol}
                {((together - dealPrice) * rate).toFixed(2)}
              </p>
            )}

            <div>
              <h2 className="mb-3 text-base font-semibold text-stone-900">
                Products in this bundle
              </h2>
              <ul className="space-y-3">
                {pricedProducts.map(({ product, price }) => (
                  <li
                    key={product.id}
                    className="flex items-center gap-3 rounded-xl border border-gray-100 p-3"
                  >
                    <Link
                      href={product.path}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-50"
                    >
                      <Image
                        src={product.image || FALLBACK_IMAGE}
                        alt={product.name}
                        fill
                        sizes="64px"
                        className="object-contain p-1"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={product.path}
                        className="font-semibold text-stone-900 hover:underline"
                      >
                        {product.name}
                        {product.weight ? ` ${product.weight}` : ""}
                      </Link>
                      {price != null ? (
                        <p className="mt-0.5 text-sm text-gray-600">
                          {symbol}
                          {(price * rate).toFixed(2)}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-sm text-amber-700">
                          Price unavailable
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {error ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{error}</p>
              </div>
            ) : null}

            <button
              type="button"
              onClick={(event) => {
                void addWholeBundle(event);
              }}
              disabled={!pricesReady || adding}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#F18A00] px-4 text-sm font-bold text-white transition hover:bg-[#e07d00] disabled:cursor-not-allowed disabled:opacity-60 sm:h-[52px] sm:text-base"
            >
              <ShoppingCart className="h-5 w-5 shrink-0" />
              Add bundle to cart
            </button>

            <button
              type="button"
              onClick={async (event) => {
                const added = await addWholeBundle(event);
                if (added) router.push("/checkout");
              }}
              disabled={!pricesReady || adding}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-[#1A1A1A] text-sm font-bold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60 sm:h-[52px] sm:text-base"
            >
              Checkout bundle
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
