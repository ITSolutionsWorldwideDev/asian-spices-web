export type ShopSubcategory = {
  id: string;
  name: string;
  slug: string;
  /** Present on /api/category/[slug]; optional on the mega-menu list */
  product_count?: number;
  category_slug?: string;
};

/** Brand row from /api/category/[slug] (same shape as getBrands) */
export type ShopBrand = {
  brand_id: string;
  name: string;
  product_count?: number | string;
};

export type ShopCategory = {
  id: string;
  name: string;
  slug: string;
  /** Present on /api/category/all filter sidebar */
  product_count?: number | string;
  subcategories?: ShopSubcategory[];
};
