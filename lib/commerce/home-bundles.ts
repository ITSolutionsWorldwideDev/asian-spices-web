import { pool } from "@/core/db";
import { getProductRelativePath } from "@/lib/catalog/product-path";
import { getProductsUncached } from "@/lib/dbactions/products/list";
import { toCleanImageUrl } from "@/lib/media/toCleanImageUrl";

export type HomeBundleProduct = {
  id: string;
  name: string;
  slug: string;
  path: string;
  weight: string | null;
  image: string | null;
  images: string[];
  category_id: string | null;
  category_slug: string | null;
  subcategory_slug: string | null;
  base_price: number;
  min_offered_price: number | null;
  sale_price: number | null;
  discount_type: string | null;
  discount_value: number | null;
  /** Catalog stock for the country. Null when the product has no catalog row. */
  stock: number | null;
};

export type HomeBundleDeal = {
  id: string;
  name: string;
  deal_price: number | null;
  amount_type: string | null;
  amount_value: number | null;
  ends_at: string | null;
  products: HomeBundleProduct[];
};

type BundleRuleRow = {
  id: string;
  name: string;
  deal_price: string | number | null;
  amount_type: string | null;
  amount_value: string | number | null;
  starts_at: string | null;
  ends_at: string | null;
  coupon_code: string | null;
  customer_scope: string | null;
};

function ruleIsPublic(rule: BundleRuleRow, now: Date) {
  if (rule.starts_at && new Date(rule.starts_at) > now) return false;
  if (rule.ends_at && new Date(rule.ends_at) < now) return false;
  if (rule.coupon_code) return false;
  if ((rule.customer_scope || "all") !== "all") return false;
  return true;
}

async function loadAllProductImages(productIds: string[]) {
  const images = new Map<string, string[]>();
  if (!productIds.length) return images;

  const result = await pool.query(
    `
    SELECT
      pi.product_id::text AS product_id,
      md.file_url
    FROM store_product_images pi
    LEFT JOIN media md
      ON md.media_id = pi.url::int
    WHERE pi.product_id = ANY($1::uuid[])
    ORDER BY
      pi.product_id,
      pi.is_primary DESC NULLS LAST,
      pi.sort_order ASC NULLS LAST,
      pi.id ASC
    `,
    [productIds],
  );

  for (const row of result.rows) {
    const url = row.file_url ? toCleanImageUrl(String(row.file_url)) : "";
    if (!url) continue;
    const productId = String(row.product_id);
    const current = images.get(productId) || [];
    if (!current.includes(url)) current.push(url);
    images.set(productId, current);
  }

  return images;
}

/** Active public bundle deals for the home page, with every product image and price field. */
export async function loadHomeBundleDeals(
  countryCode: string = "NL",
): Promise<HomeBundleDeal[]> {
  try {
    const rulesRes = await pool.query<BundleRuleRow>(
      `
      SELECT
        id::text AS id,
        name,
        deal_price,
        amount_type,
        amount_value,
        starts_at,
        ends_at,
        coupon_code,
        customer_scope
      FROM discount_rules
      WHERE status = 1
        AND rule_type = 'bundle'
      ORDER BY created_at ASC
      `,
    );

    const now = new Date();
    const rules = rulesRes.rows.filter((rule) => ruleIsPublic(rule, now));
    if (!rules.length) return [];

    const targetsRes = await pool.query(
      `
      SELECT rule_id::text AS rule_id, product_id::text AS product_id
      FROM discount_rule_targets
      WHERE rule_id = ANY($1::uuid[])
        AND product_id IS NOT NULL
      `,
      [rules.map((rule) => rule.id)],
    );

    const productIdsByRule = new Map<string, string[]>();
    for (const row of targetsRes.rows) {
      const ruleId = String(row.rule_id);
      const productId = String(row.product_id);
      const current = productIdsByRule.get(ruleId) || [];
      if (!current.includes(productId)) current.push(productId);
      productIdsByRule.set(ruleId, current);
    }

    const allProductIds = [
      ...new Set([...productIdsByRule.values()].flat()),
    ];
    if (!allProductIds.length) return [];

    const [products, imagesByProduct] = await Promise.all([
      getProductsUncached({
        productIds: allProductIds,
        countryCode,
        showUnavailable: true,
        limit: null,
        page: 1,
        category: "",
        sort: "newest",
      }),
      loadAllProductImages(allProductIds),
    ]);

    const productsById = new Map(
      (products || []).map((product: any) => [String(product.id), product]),
    );

    return rules
      .map((rule) => {
        const productIds = productIdsByRule.get(rule.id) || [];
        const bundleProducts = productIds
          .map((productId) => {
            const product = productsById.get(productId);
            if (!product) return null;
            const images = imagesByProduct.get(productId) || [];
            const primary =
              images[0] ||
              (product.image ? String(product.image) : null);
            return {
              id: productId,
              name: String(product.name || "Product"),
              slug: String(product.slug || ""),
              path: getProductRelativePath({
                slug: String(product.slug || ""),
                category_slug: product.category_slug || null,
                subcategory_slug: product.subcategory_slug || null,
              }),
              weight: product.weight ? String(product.weight) : null,
              image: primary,
              images: images.length ? images : primary ? [primary] : [],
              category_id: product.category_id
                ? String(product.category_id)
                : null,
              category_slug: product.category_slug
                ? String(product.category_slug)
                : null,
              subcategory_slug: product.subcategory_slug
                ? String(product.subcategory_slug)
                : null,
              base_price: Number(product.base_price || 0),
              stock:
                product.total_available_stock == null ||
                product.total_available_stock === ""
                  ? null
                  : Number(product.total_available_stock),
              min_offered_price:
                product.min_offered_price != null &&
                product.min_offered_price !== ""
                  ? Number(product.min_offered_price)
                  : null,
              sale_price:
                product.sale_price != null && product.sale_price !== ""
                  ? Number(product.sale_price)
                  : null,
              discount_type: product.discount_type || null,
              discount_value:
                product.discount_value != null && product.discount_value !== ""
                  ? Number(product.discount_value)
                  : null,
            } satisfies HomeBundleProduct;
          })
          .filter((product): product is HomeBundleProduct => Boolean(product));

        if (bundleProducts.length < 2) return null;

        return {
          id: rule.id,
          name: String(rule.name || "Bundle deal"),
          deal_price:
            rule.deal_price != null ? Number(rule.deal_price) : null,
          amount_type: rule.amount_type || null,
          amount_value:
            rule.amount_value != null ? Number(rule.amount_value) : null,
          ends_at: rule.ends_at || null,
          products: bundleProducts,
        } satisfies HomeBundleDeal;
      })
      .filter((deal): deal is HomeBundleDeal => Boolean(deal));
  } catch (error: any) {
    if (error?.code === "42P01") return [];
    throw error;
  }
}

const BUNDLE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One active public bundle, or null when the id is missing or not currently offered. */
export async function loadHomeBundleDeal(
  bundleId: string,
  countryCode: string = "NL",
): Promise<HomeBundleDeal | null> {
  if (!BUNDLE_ID.test(bundleId)) return null;
  const deals = await loadHomeBundleDeals(countryCode);
  return deals.find((deal) => deal.id === bundleId) || null;
}
