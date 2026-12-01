import { getTaxRules } from "@/lib/dbactions/tax-rules";
import { getProductsListing } from "./list";
import { getBrands, getCategories, getSubcategories } from "./filters";

/** Listing page seed + sidebar data for category / products pages (SSR / JS-off). */
export async function getListingPageSeed(filters: {
  category: string;
  subcategories?: string[];
  brands?: string[];
  minPrice?: string;
  maxPrice?: string;
  rate?: string | number;
  search?: string;
  page?: number;
  sort?: string;
}) {
  const category = filters.category || "all";
  const isAllProducts = category === "all";
  const brandCategory = isAllProducts ? "all" : category;
  const page = Number(filters.page || 1);

  const [listing, brands, initialTaxRules, sidebarList] = await Promise.all([
    // Match /api/products so SSR page counts match the client fetch
    getProductsListing({
      ...filters,
      countryCode: "NL",
      limit: 20,
      page,
      showUnavailable: true,
    }),
    getBrands(brandCategory, filters),
    getTaxRules("NL"),
    // View All needs top-level categories; category pages need subcategories
    isAllProducts
      ? getCategories({})
      : getSubcategories(category, filters),
  ]);

  return {
    products: listing.products,
    pagination: listing.pagination,
    brands,
    initialTaxRules,
    subcategories: isAllProducts ? [] : sidebarList,
    categories: isAllProducts ? sidebarList : undefined,
  };
}
