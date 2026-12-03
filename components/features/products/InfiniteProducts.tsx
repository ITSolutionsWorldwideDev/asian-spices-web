"use client";

import { useEffect, useMemo } from "react";
import ProductCard from "@/components/ui/ProductCard";
import ProductPagination from "@/components/features/products/ProductPagination";
import { mapProductCardData } from "@/lib/catalog/map-product-card";
import { useLoaderStore } from "@/store/useLoaderStore";
import { useGlobalStore } from "@/store/useGlobalStore";
import { useProductsListQuery } from "@/tanstack-queries/products";
import type { TaxRule } from "@/types/location";

export default function InfiniteProducts({
  initialProducts,
  initialPagination,
  filters,
  initialTaxRules,
}: {
  initialProducts?: any[];
  initialPagination?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  filters: any;
  initialTaxRules?: TaxRule[];
}) {
  const country = useGlobalStore((s) => s.selectedCountry) || "NL";
  const { show, hide } = useLoaderStore();

  // Filters come from the server (SSR / searchParams) so page 2+ HTML works with JS off
  const page = Number(filters?.page || 1);

  const seed =
    Array.isArray(initialProducts) &&
    initialPagination != null &&
    Number(initialPagination.page) === page
      ? { products: initialProducts, pagination: initialPagination }
      : undefined;

  const { data, isLoading, isFetching } = useProductsListQuery(
    filters,
    country,
    seed,
  );

  const products = useMemo(
    () => mapProductCardData(data?.products ?? []),
    [data?.products],
  );

  const currentPage = data?.pagination?.page || page;
  const totalPages = data?.pagination?.totalPages || 1;

  useEffect(() => {
    if (isFetching && products.length > 0) show("Loading Products...");
    else hide();
  }, [isFetching, products.length, show, hide]);

  if (isLoading && products.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500">Loading products...</div>
    );
  }

  return (
    <>
      <ProductCard
        products={products}
        disableSlicing={true}
        initialTaxRules={initialTaxRules}
        gridClassName="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 min-[1440px]:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5 mt-6 sm:mt-8 lg:mt-10"
      />
      <ProductPagination currentPage={currentPage} totalPages={totalPages} />
    </>
  );
}
