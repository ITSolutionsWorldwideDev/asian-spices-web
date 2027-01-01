import { pool } from "@/core/db";
import { getProductRelativePath } from "@/lib/catalog/product-path";

export type BundleProductLink = {
  id: string;
  name: string;
  path: string;
};

/** Load names and shop links for products that belong to a bundle. */
export async function loadBundleProductLinks(
  productIds: string[],
): Promise<Map<string, BundleProductLink>> {
  const ids = [...new Set(productIds.filter(Boolean))];
  const products = new Map<string, BundleProductLink>();
  if (!ids.length) return products;

  const result = await pool.query(
    `
    SELECT
      p.id::text AS id,
      p.name,
      p.slug,
      c.slug AS category_slug,
      sc.slug AS subcategory_slug
    FROM store_products p
    LEFT JOIN store_categories c
      ON p.category_id = c.id
    LEFT JOIN store_subcategories sc
      ON sc.id = p.subcategory_id
    WHERE p.id = ANY($1::uuid[])
      AND p.status = 1
    `,
    [ids],
  );

  for (const row of result.rows) {
    const id = String(row.id);
    products.set(id, {
      id,
      name: String(row.name || "Product"),
      path: getProductRelativePath({
        slug: String(row.slug || ""),
        category_slug: row.category_slug || null,
        subcategory_slug: row.subcategory_slug || null,
      }),
    });
  }

  return products;
}
