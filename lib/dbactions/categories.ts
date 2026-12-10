import { cache } from "react";
import { pool } from "@/core/db";
import { getOrSet } from "@/lib/redis/cache";
import { REDIS_KEYS, REDIS_TTL } from "@/lib/redis/keys";

type ShopCategory = {
  id: string;
  name: string;
  slug: string;
  subcategories: { id: string; name: string; slug: string }[];
};

/** DB-only shop categories (no Redis) — used by the home page bundle cache. */
export async function fetchShopCategoriesFromDb(): Promise<ShopCategory[]> {
  const { rows } = await pool.query<{
    id: string;
    name: string;
    slug: string;
    subcategory_id: string | null;
    subcategory_name: string | null;
    subcategory_slug: string | null;
  }>(
    `SELECT c.id, c.name, c.slug,
            sc.id AS subcategory_id, sc.name AS subcategory_name, sc.slug AS subcategory_slug
     FROM store_categories c
     LEFT JOIN store_subcategories sc
       ON sc.category_id = c.id
      AND sc.status = 1
      AND EXISTS (
        SELECT 1 FROM store_products p
        WHERE p.subcategory_id = sc.id AND p.status = 1
      )
     WHERE c.status = 1
       AND LOWER(c.slug) <> 'healthy-living'
       AND LOWER(c.slug) <> 'herbal-food-supplements'
       AND LOWER(c.name) <> 'herbal food supplements'
       AND EXISTS (
         SELECT 1 FROM store_products p
         WHERE p.category_id = c.id AND p.status = 1
       )
     ORDER BY c.name ASC, sc.name ASC`,
  );

  const map = new Map<string, ShopCategory>();

  for (const row of rows) {
    let cat = map.get(row.id);
    if (!cat) {
      cat = { id: row.id, name: row.name, slug: row.slug, subcategories: [] };
      map.set(row.id, cat);
    }
    if (row.subcategory_id && row.subcategory_name && row.subcategory_slug) {
      cat.subcategories.push({
        id: row.subcategory_id,
        name: row.subcategory_name,
        slug: row.subcategory_slug,
      });
    }
  }

  return Array.from(map.values());
}

/** Active categories + subcategories for the shop mega menu.
 *  cache() = one fetch per request when layout + Home both call this. */
export const getShopCategories = cache(async (): Promise<ShopCategory[]> =>
  getOrSet(
    REDIS_KEYS.SHOP_CATEGORIES,
    REDIS_TTL.SHOP_CATEGORIES,
    fetchShopCategoriesFromDb,
  ),
);

export const getStoreCategoryBySlug = async (slug: string) => {
  const normalized = (slug || "").toLowerCase().trim();
  const variations = [normalized];
  if (normalized === "kitchen-appliance") variations.push("kitchen-appliances");
  if (normalized === "kitchen-appliances") variations.push("kitchen-appliance");
  if (normalized === "others") variations.push("other");
  if (normalized === "other") variations.push("others");

  const { rows } = await pool.query<{ id: string; name: string; slug: string }>(
    `SELECT id, name, slug FROM store_categories
     WHERE LOWER(slug) = ANY($1::text[]) AND status = 1`,
    [variations],
  );
  return rows[0] ?? null;
};

/** If slug matches a category or subcategory that has active products, return catalog info. */
export const getCatalogMatchForSlug = async (slug: string) => {
  const { rows: categoryRows } = await pool.query<{
    id: string;
    name: string;
    slug: string;
  }>(
    `SELECT c.id, c.name, c.slug
     FROM store_categories c
     WHERE LOWER(c.slug) = LOWER($1) AND c.status = 1
       AND EXISTS (
         SELECT 1 FROM store_products p
         WHERE p.category_id = c.id AND p.status = 1
       )
     LIMIT 1`,
    [slug],
  );

  if (categoryRows[0]) {
    return {
      categorySlug: categoryRows[0].slug,
      categoryName: categoryRows[0].name,
      subcategoryId: null as string | null,
      subcategorySlug: null as string | null,
      subcategoryName: null as string | null,
    };
  }

  const { rows: subcategoryRows } = await pool.query<{
    id: string;
    name: string;
    slug: string;
    category_slug: string;
    category_name: string;
  }>(
    `SELECT sc.id, sc.name, sc.slug,
            c.slug AS category_slug, c.name AS category_name
     FROM store_subcategories sc
     JOIN store_categories c ON c.id = sc.category_id
     WHERE LOWER(sc.slug) = LOWER($1)
       AND sc.status = 1
       AND c.status = 1
       AND EXISTS (
         SELECT 1 FROM store_products p
         WHERE p.subcategory_id = sc.id AND p.status = 1
       )
     LIMIT 1`,
    [slug],
  );

  if (subcategoryRows[0]) {
    return {
      categorySlug: subcategoryRows[0].category_slug,
      categoryName: subcategoryRows[0].category_name,
      subcategoryId: subcategoryRows[0].id,
      subcategorySlug: subcategoryRows[0].slug,
      subcategoryName: subcategoryRows[0].name,
    };
  }

  return null;
};

export const getStoreSubcategoryBySlug = async (
  categorySlug: string,
  subcategorySlug: string,
) => {
  const catNormalized = (categorySlug || "").toLowerCase().trim();
  const catVariations = [catNormalized];
  if (catNormalized === "kitchen-appliance") catVariations.push("kitchen-appliances");
  if (catNormalized === "kitchen-appliances") catVariations.push("kitchen-appliance");
  if (catNormalized === "others") catVariations.push("other");
  if (catNormalized === "other") catVariations.push("others");

  const subNormalized = (subcategorySlug || "").toLowerCase().trim();
  const subVariations = [subNormalized];
  if (subNormalized === "others") subVariations.push("other");
  if (subNormalized === "other") subVariations.push("others");

  const { rows } = await pool.query<{
    id: string;
    name: string;
    slug: string;
    category_id: string;
    category_name: string;
    category_slug: string;
  }>(
    `SELECT sc.id, sc.name, sc.slug, sc.category_id,
            c.name AS category_name, c.slug AS category_slug
     FROM store_subcategories sc
     JOIN store_categories c ON c.id = sc.category_id
     WHERE LOWER(c.slug) = ANY($1::text[])
       AND LOWER(sc.slug) = ANY($2::text[])
       AND sc.status = 1
       AND c.status = 1`,
    [catVariations, subVariations],
  );
  return rows[0] ?? null;
};

export const getCategoryWithSubcategories = async (slug: string) => {
  try {
    const categoryResult = await pool.query(
      `SELECT id, slug
       FROM store_categories
       WHERE LOWER(slug) = LOWER($1)
         AND status = 1`,
      [slug],
    );

    if (categoryResult.rows.length === 0) {
      return { error: "Category not found" };
    }

    const category = categoryResult.rows[0];

    const subCategoryResult = await pool.query(
      `SELECT
         id,
         name,
         slug,
         (
           SELECT COUNT(*)::int
           FROM store_products p
           WHERE p.subcategory_id = store_subcategories.id
             AND p.status = 1
         ) AS product_count
       FROM store_subcategories
       WHERE category_id = $1
         AND status = 1
       ORDER BY name ASC`,
      [category.id],
    );

    return {
      category,
      subcategories: subCategoryResult.rows,
    };
  } catch (error) {
    console.error("DB Action Error:", error);
    return { error: "Database error" };
  }
};
