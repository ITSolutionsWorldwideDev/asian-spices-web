// apps/web/components/layout/products/InfiniteProducts.tsx

"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import ProductCard from "@/components/ui/ProductCard";
import { mapProductCardData } from "@/lib/catalog/map-product-card";
import { useLoaderStore } from "@/store/useLoaderStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useProductsInfiniteQuery } from "@/tanstack-queries/products";

const PAGE_SIZE = 20;

export default function InfiniteProducts({ initialProducts, filters }: any) {
  const { selectedCountry } = useGlobalStore();
  const country = selectedCountry || "NL";
  const { show, hide } = useLoaderStore();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const {
    data,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    fetchNextPage,
  } = useProductsInfiniteQuery(filters, country, initialProducts);

  // Keep mapped cards stable while infinite pages are unchanged
  const products = useMemo(() => {
    const raw = data?.pages?.flatMap((page) => page) ?? [];
    // Dedupe by id in case a page boundary overlaps
    const map = new Map<string, any>();
    mapProductCardData(raw).forEach((p: any) => {
      if (p?.id != null) map.set(String(p.id), p);
    });
    return Array.from(map.values());
  }, [data]);

  // Reset the visible window when filters or country change
  const filterKey = JSON.stringify({ ...filters, country });
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filterKey]);

  // Global overlay only for Load More — first page uses the inline placeholder
  useEffect(() => {
    if (isFetchingNextPage) {
      show("Loading Products...");
      return;
    }
    hide();
  }, [isFetchingNextPage, show, hide]);

  const atEnd = !hasNextPage && visibleCount >= products.length;
  const showButton = products.length > PAGE_SIZE || Boolean(hasNextPage);
  const visibleProducts = products.slice(0, visibleCount);

  const handleToggleProducts = async () => {
    // Show Less — keep cache, just shrink the visible window
    if (atEnd) {
      setVisibleCount(PAGE_SIZE);
      return;
    }

    // Reveal already-loaded products before hitting the network
    if (visibleCount < products.length) {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, products.length));
      return;
    }

    if (!hasNextPage || isFetchingNextPage) return;

    const result = await fetchNextPage();
    const lastPage =
      result.data?.pages?.[result.data.pages.length - 1] ?? [];
    setVisibleCount((prev) => prev + lastPage.length);
  };

  // First load is TanStack-only on category pages — show a simple placeholder
  if (isLoading && products.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500">Loading products...</div>
    );
  }

  return (
    <>
      <ProductCard
        products={visibleProducts}
        disableSlicing={true}
        gridClassName="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 min-[1440px]:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5 mt-6 sm:mt-8 lg:mt-10"
      />

      {showButton && (
        <div className="mt-8 mb-10 flex justify-center">
          <button
            type="button"
            onClick={handleToggleProducts}
            disabled={isFetchingNextPage || (isLoading && products.length === 0)}
            className="flex cursor-pointer items-center justify-center rounded-lg bg-gradient-to-r from-orange-400 to-orange-500 px-10 py-2.5 font-semibold text-white shadow transition hover:from-amber-600 hover:to-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isFetchingNextPage ? (
              "Loading..."
            ) : atEnd ? (
              <>
                Show Less
                <ArrowUp className="ml-3 h-4 w-4" />
              </>
            ) : (
              <>
                Load More
                <ArrowDown className="ml-3 h-4 w-4" />
              </>
            )}
          </button>
        </div>
      )}
    </>
  );
}
