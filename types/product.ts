// apps/web/types/product.ts

/** One extra info block on the product page (store_products.info_sections) */
export interface ProductInfoBlock {
  title: string;
  description: string;
  /** Optional links for rows like "Goes well with" */
  links?: { label: string; href?: string }[] | null;
}

/** One row of the nutrition table (store_products.nutrition) */
export interface ProductNutritionRow {
  label: string;
  value: string;
  indented?: boolean;
}

export interface Product {
  id: string;

  name: string;
  slug: string;
  description?: string;
  health_benefits?: string | null;

  /** Always an array on the detail page (empty when the DB has nothing / bad data) */
  info_sections?: ProductInfoBlock[];
  nutrition?: ProductNutritionRow[];

  base_price: number;
  min_offered_price?: number;
  sale_price?: number;
  quantity: number;

  category_id: string;
  subcategory_id?: string;
  brand_id?: string;
  brand_name?: string | null;

  category_slug?: string;
  subcategory_name?: string;
  subcategory_slug?: string;

  country_of_origin?: string;

  /** Fulfilling store/seller for the customer country */
  seller_name?: string | null;

  discount_type?: string;
  discount_value?: number;
  promo_code?: string;
  offer_only?: boolean;
  offer_badge?: string | null;
  offer_hint?: string | null;
  offer_rule_type?: string | null;
  offer_amount_type?: string | null;
  offer_amount_value?: number | null;
  offer_bundle_products?: { id: string; name: string; path: string }[] | null;

  savings?: number;

  created_at: string;
  updated_at: string;

  // 🔥 UI fields (derived / optional)
  images?: string[];
  highlights?: string[];

  rating?: number;
  avg_rating?: number;
  reviews?: number;
  reviewCount?: number;

  unit?: string;
  weight?: string | number | null;
  badge?: string;
  shippingNote?: string;
}