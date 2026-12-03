import axios from "axios";
import type { ShopBrand, ShopCategory, ShopSubcategory } from "@/types/categories";

export async function fetchProductCategories(): Promise<ShopCategory[]> {
  const { data } = await axios.get<{ categories: ShopCategory[] }>(
    "/api/categories",
  );

  return data.categories || [];
}

/** Full category sidebar payload — existing /api/category/[slug] (incl. slug "all") */
export async function fetchCategorySidebar(slug: string): Promise<{
  subcategories: ShopSubcategory[];
  brands: ShopBrand[];
  categories: ShopCategory[];
}> {
  const { data } = await axios.get<{
    subcategories?: ShopSubcategory[];
    brands?: ShopBrand[];
    categories?: ShopCategory[];
    error?: string;
  }>(`/api/category/${slug}`);

  if (data.error) {
    throw new Error(data.error);
  }

  return {
    subcategories: data.subcategories || [],
    brands: data.brands || [],
    categories: data.categories || [],
  };
}

/** Subcategories only — same route / cache as sidebar */
export async function fetchCategorySubcategories(
  slug: string,
): Promise<ShopSubcategory[]> {
  const data = await fetchCategorySidebar(slug);
  return data.subcategories;
}
