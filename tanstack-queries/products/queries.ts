"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  fetchExploreProducts,
  fetchFlashSaleProducts,
  fetchProductsList,
} from "./api";
import { productKeys } from "./keys";

const LIST_PAGE_SIZE = 20;
// Server category pages load products with default country NL
const SSR_DEFAULT_COUNTRY = "NL";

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

/** Category / products listing — infinite pages via existing /api/products */
export function useProductsInfiniteQuery(
  filters: Record<string, unknown>,
  country: string,
  initialProducts?: any[],
) {
  const cleanCountry = (country || "NL").toUpperCase();
  // Stable key from filters only (country is a separate key part)
  const filtersKey = JSON.stringify(filters || {});

  // Optional SSR seed (e.g. /products page) — only when we actually have items
  const canUseSsrSeed =
    cleanCountry === SSR_DEFAULT_COUNTRY &&
    Array.isArray(initialProducts) &&
    initialProducts.length > 0;

  return useInfiniteQuery({
    queryKey: productKeys.list(filtersKey, cleanCountry),
    queryFn: ({ pageParam }) =>
      fetchProductsList({
        filters,
        country: cleanCountry,
        page: pageParam,
        limit: LIST_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < LIST_PAGE_SIZE) return undefined;
      return allPages.length + 1;
    },
    initialData: canUseSsrSeed
      ? {
          pages: [initialProducts],
          pageParams: [1],
        }
      : undefined,
    // Avoid instant refetch of the SSR-seeded first page
    staleTime: canUseSsrSeed ? 30_000 : 0,
    enabled: Boolean(cleanCountry),
  });
}
