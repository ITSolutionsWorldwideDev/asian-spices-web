"use client";

import { useQuery } from "@tanstack/react-query";
import type { ShopCategory } from "@/types/categories";
import {
  fetchCategorySidebar,
  fetchProductCategories,
} from "./api";
import { categoryKeys } from "./keys";

export function useProductCategoriesQuery(initialData?: ShopCategory[]) {
  return useQuery({
    queryKey: categoryKeys.list(),
    queryFn: fetchProductCategories,
    initialData,
  });
}

/** Shared sidebar query — one network call for subcategories + brands (+ categories for "all") */
function useCategorySidebarQuery(slug: string) {
  return useQuery({
    queryKey: categoryKeys.sidebar(slug),
    queryFn: () => fetchCategorySidebar(slug),
    enabled: Boolean(slug),
  });
}

/** Subcategories for one category page (filter sidebar) */
export function useCategorySubcategoriesQuery(slug: string) {
  return useQuery({
    queryKey: categoryKeys.sidebar(slug),
    queryFn: () => fetchCategorySidebar(slug),
    select: (data) => data.subcategories,
    enabled: Boolean(slug),
  });
}

/** Brands for category page or View All (slug "all") — same /api/category/[slug] */
export function useCategoryBrandsQuery(slug: string) {
  return useQuery({
    queryKey: categoryKeys.sidebar(slug),
    queryFn: () => fetchCategorySidebar(slug),
    select: (data) => data.brands,
    enabled: Boolean(slug),
  });
}

/** Top-level filter categories for View All — same /api/category/all call */
export function useCategoryFilterCategoriesQuery(slug: string) {
  return useQuery({
    queryKey: categoryKeys.sidebar(slug),
    queryFn: () => fetchCategorySidebar(slug),
    select: (data) => data.categories,
    enabled: Boolean(slug),
  });
}

export { useCategorySidebarQuery };
