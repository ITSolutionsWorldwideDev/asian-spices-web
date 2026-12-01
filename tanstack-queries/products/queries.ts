"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchExploreProducts,
  fetchFlashSaleProducts,
  fetchProductDetail,
  fetchProductsList,
  type ProductDetailResult,
  type ProductsListResult,
} from "./api";
import { productKeys } from "./keys";

const LIST_PAGE_SIZE = 20;
// Server category pages load products with default country NL
const SSR_DEFAULT_COUNTRY = "NL";
/** Product detail stays fresh in React Query on revisit */
const DETAIL_STALE_TIME = 5 * 60_000; // 5 minutes
const DETAIL_GC_TIME = 15 * 60_000;

export function useFlashSaleProductsQuery(initialData?: any[]) {
  return useQuery({
    queryKey: productKeys.flashSale(),
    queryFn: fetchFlashSaleProducts,
    // SSR seed so the section can render without waiting on client JS
    initialData: initialData?.length ? initialData : undefined,
  });
}

/** Home Explore section — same logic as the old fetch in ExploreTheCollection */
export function useExploreProductsQuery(
  category: string,
  country: string,
  initialData?: any[],
) {
  const cleanCategory = category || "all";
  const cleanCountry = (country || "NL").toUpperCase();

  return useQuery({
    queryKey: productKeys.explore(cleanCategory, cleanCountry),
    queryFn: () =>
      fetchExploreProducts({
        category: cleanCategory,
        country: cleanCountry,
      }),
    enabled: Boolean(cleanCountry),
    // SSR seed for default "all" / NL so the section HTML works with JS off
    initialData:
      cleanCategory === "all" &&
      cleanCountry === SSR_DEFAULT_COUNTRY &&
      initialData?.length
        ? initialData
        : undefined,
  });
}

/** How long a visited category/list page stays fresh in React Query (no refetch) */
const LIST_STALE_TIME = 5 * 60_000; // 5 minutes
const LIST_GC_TIME = 15 * 60_000; // keep unused pages in memory a bit longer

/** Category / products listing — one page, driven by URL `page` */
export function useProductsListQuery(
  filters: Record<string, unknown>,
  country: string,
  initialData?: ProductsListResult,
) {
  const cleanCountry = (country || "NL").toUpperCase();
  const page = Number(filters?.page || 1);
  // Exclude page from the filters key so country/filter changes share cleanly
  const { page: _page, ...filtersWithoutPage } = filters || {};
  const filtersKey = JSON.stringify(filtersWithoutPage);

  // Trust SSR seed for this page (including empty out-of-range pages that still have total)
  const canUseSsrSeed =
    cleanCountry === SSR_DEFAULT_COUNTRY &&
    initialData != null &&
    Array.isArray(initialData.products) &&
    (initialData.products.length > 0 ||
      Number(initialData.pagination?.total) > 0);

  return useQuery({
    queryKey: productKeys.list(filtersKey, cleanCountry, page),
    queryFn: () =>
      fetchProductsList({
        filters: filtersWithoutPage,
        country: cleanCountry,
        page,
        limit: LIST_PAGE_SIZE,
      }),
    // Only seed when the cache is empty — revisit uses cache (no request while fresh)
    initialData: canUseSsrSeed ? initialData : undefined,
    initialDataUpdatedAt: canUseSsrSeed ? Date.now() : undefined,
    staleTime: LIST_STALE_TIME,
    gcTime: LIST_GC_TIME,
    enabled: Boolean(cleanCountry),
  });
}

/** Product detail — SSR first, React Query cache on same-session revisit */
export function useProductDetailQuery(
  slug: string,
  country: string,
  initialData?: ProductDetailResult,
) {
  const cleanSlug = slug || "";
  const cleanCountry = (country || "NL").toUpperCase();

  const canUseSsrSeed =
    Boolean(cleanSlug) &&
    initialData?.product?.id != null &&
    initialData.product.slug === cleanSlug;

  return useQuery({
    queryKey: productKeys.detail(cleanSlug, cleanCountry),
    queryFn: () =>
      fetchProductDetail({
        slug: cleanSlug,
        country: cleanCountry,
      }),
    // Only seed when cache is empty — revisit uses cache while fresh
    initialData: canUseSsrSeed ? initialData : undefined,
    initialDataUpdatedAt: canUseSsrSeed ? Date.now() : undefined,
    staleTime: DETAIL_STALE_TIME,
    gcTime: DETAIL_GC_TIME,
    enabled: Boolean(cleanSlug && cleanCountry),
  });
}
