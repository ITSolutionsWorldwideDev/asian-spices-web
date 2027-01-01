import { pool } from "@/core/db";
import { getProductsUncached } from "@/lib/dbactions/products/list";
import {
  loadBundleProductLinks,
  type BundleProductLink,
} from "@/lib/commerce/bundle-products";

type DisplayRule = {
  id: string;
  rule_type: string;
  starts_at: string | null;
  ends_at: string | null;
  amount_type: string | null;
  amount_value: number | null;
  customer_scope: string;
  coupon_code: string | null;
  buy_qty: number | null;
  get_qty: number | null;
  get_discount_percent: number | null;
  required_qty: number | null;
  deal_price: number | null;
  target_scope: string;
  product_ids: string[];
  category_ids: string[];
  tiers: { min_qty: number; discount_percent: number }[];
};

export type FlashSaleOffer = {
  rule_type: string;
  badge: string;
  hint: string;
  amount_type: string | null;
  amount_value: number | null;
  bundle_products?: BundleProductLink[];
};

function moneyLabel(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function ruleIsVisibleOnFlashSale(rule: DisplayRule, now: Date) {
  if (rule.rule_type === "simple") return false;
  if (rule.starts_at && new Date(rule.starts_at) > now) return false;
  if (rule.ends_at && new Date(rule.ends_at) < now) return false;
  if (rule.coupon_code) return false;
  if ((rule.customer_scope || "all") !== "all") return false;
  return true;
}

function sortedTiers(rule: DisplayRule) {
  return [...rule.tiers].sort((a, b) => a.min_qty - b.min_qty);
}

function badgeForRule(rule: DisplayRule) {
  if (rule.rule_type === "simple") {
    if (rule.amount_type === "percentage") {
      return `${Number(rule.amount_value || 0)}% OFF`;
    }
    if (rule.amount_type === "fixed") {
      return `€${moneyLabel(Number(rule.amount_value || 0))} OFF`;
    }
    if (rule.amount_type === "sale_price") {
      return `SALE €${moneyLabel(Number(rule.amount_value || 0))}`;
    }
  }

  if (rule.rule_type === "quantity_tier") {
    const first = sortedTiers(rule)[0];
    if (!first) return "Buy more, save more";
    return `Buy ${first.min_qty}+: ${first.discount_percent}% off`;
  }

  if (rule.rule_type === "buy_x_get_y") {
    const buy = Number(rule.buy_qty || 0);
    const get = Number(rule.get_qty || 0);
    const percent = Number(rule.get_discount_percent ?? 100);
    if (percent >= 100) return `Buy ${buy}, get ${get} free`;
    return `Buy ${buy}, get ${get} at ${percent}% off`;
  }

  if (rule.rule_type === "n_for_price") {
    return `${Number(rule.required_qty || 0)} for €${moneyLabel(Number(rule.deal_price || 0))}`;
  }

  // if (rule.rule_type === "build_your_own") {
  //   return `Pick ${Number(rule.required_qty || 0)} for €${moneyLabel(Number(rule.deal_price || 0))}`;
  // }

  if (rule.rule_type === "bundle") {
    if (rule.deal_price != null) {
      return `Bundle €${moneyLabel(Number(rule.deal_price))}`;
    }
    if (rule.amount_type === "percentage") {
      return `Bundle ${Number(rule.amount_value || 0)}% off`;
    }
    if (rule.amount_type === "fixed") {
      return `Bundle €${moneyLabel(Number(rule.amount_value || 0))} off`;
    }
    return "Bundle deal";
  }

  return "Offer";
}

function hintForRule(
  rule: DisplayRule,
  bundleProducts: Map<string, BundleProductLink> = new Map(),
) {
  if (rule.rule_type === "quantity_tier") {
    const tiers = sortedTiers(rule);
    if (!tiers.length) {
      return "The price above is for 1 item. A quantity discount is added in the cart.";
    }
    if (tiers.length === 1) {
      const tier = tiers[0];
      return `The price above is for 1 item. Add ${tier.min_qty} or more to get ${tier.discount_percent}% off in the cart.`;
    }
    const parts = tiers.map(
      (tier) => `${tier.min_qty} or more: ${tier.discount_percent}% off`,
    );
    return `The price above is for 1 item. Extra discount in the cart: ${parts.join("; ")}.`;
  }

  if (rule.rule_type === "buy_x_get_y") {
    const buy = Number(rule.buy_qty || 0);
    const get = Number(rule.get_qty || 0);
    const percent = Number(rule.get_discount_percent ?? 100);
    if (percent >= 100) {
      return `The price above is for 1 item. Add ${buy} to the cart and get ${get} extra bags free. You pay for ${buy}.`;
    }
    return `The price above is for 1 item. Add ${buy} to the cart: buy ${buy}, get ${get} at ${percent}% off.`;
  }

  if (rule.rule_type === "n_for_price") {
    return `The price above is for 1 item. Add ${Number(rule.required_qty || 0)} of these items to pay €${moneyLabel(Number(rule.deal_price || 0))} in the cart.`;
  }

  // if (rule.rule_type === "build_your_own") {
  //   return `The price above is for 1 item. Mix and match ${Number(rule.required_qty || 0)} items to pay €${moneyLabel(Number(rule.deal_price || 0))} in the cart.`;
  // }

  if (rule.rule_type === "bundle") {
    const names = rule.product_ids
      .map((productId) => bundleProducts.get(productId)?.name)
      .filter(Boolean);
    if (names.length) {
      return `This product is in a bundle. Buy these together to get the deal: ${names.join(", ")}.`;
    }
    return "The price above is for this product alone. Buy the bundle products together to get the deal in the cart.";
  }

  return "The price above is for 1 item. The extra offer is added in the cart.";
}

function productMatchesRule(rule: DisplayRule, product: any) {
  if (rule.rule_type === "bundle") {
    return rule.product_ids.includes(String(product.id));
  }
  if (rule.target_scope === "products") {
    return rule.product_ids.includes(String(product.id));
  }
  if (rule.target_scope === "categories") {
    return (
      !!product.category_id &&
      rule.category_ids.includes(String(product.category_id))
    );
  }
  if (rule.target_scope === "all") return true;
  return false;
}

function hasCatalogSale(product: any) {
  const discountValue = Number(product.discount_value);
  const salePrice = Number(product.sale_price);
  const basePrice = Number(product.base_price);
  return (
    (product.discount_type &&
      !Number.isNaN(discountValue) &&
      discountValue > 0) ||
    (product.sale_price != null &&
      product.sale_price !== "" &&
      salePrice > 0 &&
      salePrice < basePrice)
  );
}

async function loadDisplayRules(): Promise<DisplayRule[]> {
  try {
    const rulesRes = await pool.query(
      // Build your own bundle is paused for now; keep the saved rules for later.
      `SELECT * FROM discount_rules WHERE status = 1 AND rule_type <> 'build_your_own' ORDER BY created_at ASC`,
    );
    if (!rulesRes.rowCount) return [];

    const ids = rulesRes.rows.map((row) => row.id);
    const [targetsRes, tiersRes] = await Promise.all([
      pool.query(
        `SELECT rule_id, product_id::text AS product_id, category_id::text AS category_id
         FROM discount_rule_targets
         WHERE rule_id = ANY($1::uuid[])`,
        [ids],
      ),
      pool.query(
        `SELECT rule_id, min_qty, discount_percent
         FROM discount_rule_tiers
         WHERE rule_id = ANY($1::uuid[])
         ORDER BY min_qty ASC`,
        [ids],
      ),
    ]);

    const targetProductIds = [
      ...new Set(
        targetsRes.rows
          .map((target) => target.product_id)
          .filter(Boolean)
          .map((id) => String(id)),
      ),
    ];
    const activeIds = new Set<string>();
    if (targetProductIds.length) {
      const activeRes = await pool.query(
        `SELECT id::text AS id
         FROM store_products
         WHERE id = ANY($1::uuid[])
           AND status = 1`,
        [targetProductIds],
      );
      for (const row of activeRes.rows) activeIds.add(String(row.id));
    }

    return rulesRes.rows.map((row) => ({
      id: String(row.id),
      rule_type: String(row.rule_type),
      starts_at: row.starts_at || null,
      ends_at: row.ends_at || null,
      amount_type: row.amount_type || null,
      amount_value: row.amount_value != null ? Number(row.amount_value) : null,
      customer_scope: row.customer_scope || "all",
      coupon_code: row.coupon_code || null,
      buy_qty: row.buy_qty != null ? Number(row.buy_qty) : null,
      get_qty: row.get_qty != null ? Number(row.get_qty) : null,
      get_discount_percent:
        row.get_discount_percent != null
          ? Number(row.get_discount_percent)
          : null,
      required_qty: row.required_qty != null ? Number(row.required_qty) : null,
      deal_price: row.deal_price != null ? Number(row.deal_price) : null,
      target_scope: row.target_scope || "all",
      product_ids: targetsRes.rows
        .filter((target) => target.rule_id === row.id && target.product_id)
        .map((target) => String(target.product_id))
        .filter((productId) =>
          row.rule_type === "bundle" ? activeIds.has(productId) : true,
        ),
      category_ids: targetsRes.rows
        .filter((target) => target.rule_id === row.id && target.category_id)
        .map((target) => String(target.category_id)),
      tiers: tiersRes.rows
        .filter((tier) => tier.rule_id === row.id)
        .map((tier) => ({
          min_qty: Number(tier.min_qty),
          discount_percent: Number(tier.discount_percent),
        })),
    }));
  } catch (error: any) {
    if (error?.code === "42P01") return [];
    throw error;
  }
}

function offerForProduct(
  rules: DisplayRule[],
  product: any,
  bundleProducts: Map<string, BundleProductLink> = new Map(),
): FlashSaleOffer | null {
  const matches = rules.filter((rule) => productMatchesRule(rule, product));
  if (!matches.length) return null;
  // Prefer a product/category/bundle target over a whole-catalog rule
  const match =
    matches.find((rule) => rule.target_scope !== "all" || rule.rule_type === "bundle") ||
    matches[0];
  const bundleItems =
    match.rule_type === "bundle"
      ? match.product_ids
          .map((productId) => bundleProducts.get(productId))
          .filter((item): item is BundleProductLink => Boolean(item))
      : [];
  return {
    rule_type: match.rule_type,
    badge: badgeForRule(match),
    hint: hintForRule(match, bundleProducts),
    amount_type: match.amount_type,
    amount_value: match.amount_value,
    bundle_products: bundleItems,
  };
}

async function loadBundleProductsForRules(rules: DisplayRule[]) {
  const productIds = [
    ...new Set(
      rules
        .filter((rule) => rule.rule_type === "bundle")
        .flatMap((rule) => rule.product_ids),
    ),
  ];
  return loadBundleProductLinks(productIds);
}

function withOffer(product: any, offer: FlashSaleOffer, offerOnly: boolean) {
  return {
    ...product,
    offer_only: offerOnly,
    offer_badge: offer.badge,
    offer_hint: offer.hint,
    offer_rule_type: offer.rule_type,
    offer_amount_type: offer.amount_type,
    offer_amount_value: offer.amount_value,
    offer_bundle_products: offer.bundle_products || [],
  };
}

/** Attach the matching active public offer to one product detail payload. */
export async function attachProductDiscountOffer(product: any) {
  if (!product?.id) return product;

  const rules = (await loadDisplayRules()).filter((rule) =>
    ruleIsVisibleOnFlashSale(rule, new Date()),
  );
  if (!rules.length) return product;

  const bundleProducts = await loadBundleProductsForRules(rules);
  const offer = offerForProduct(rules, product, bundleProducts);
  if (!offer) return product;

  return withOffer(product, offer, !hasCatalogSale(product));
}

/** Add active targeted discount-rule products to the existing flash-sale list. */
export async function mergeFlashSaleDiscountOffers(
  saleProducts: any[],
  countryCode: string = "NL",
) {
  // Bundle / buy together has its own homepage section. Keep it off Flash Sale.
  const rules = (await loadDisplayRules()).filter(
    (rule) =>
      ruleIsVisibleOnFlashSale(rule, new Date()) && rule.rule_type !== "bundle",
  );
  if (!rules.length) return saleProducts;

  const bundleProducts = await loadBundleProductsForRules(rules);
  const productIds = [
    ...new Set(rules.flatMap((rule) => rule.product_ids).filter(Boolean)),
  ];
  const categoryIds = [
    ...new Set(rules.flatMap((rule) => rule.category_ids).filter(Boolean)),
  ];

  const extraLists = await Promise.all([
    productIds.length
      ? getProductsUncached({
          saleOnly: false,
          sort: "newest",
          page: 1,
          limit: null,
          countryCode,
          showUnavailable: true,
          category: "",
          productIds,
        })
      : Promise.resolve([]),
    categoryIds.length
      ? getProductsUncached({
          saleOnly: false,
          sort: "newest",
          page: 1,
          limit: null,
          countryCode,
          showUnavailable: true,
          category: "",
          categoryIds,
        })
      : Promise.resolve([]),
  ]);

  const extras = [...extraLists[0], ...extraLists[1]];
  const seen = new Set(saleProducts.map((product) => String(product.id)));
  const merged = saleProducts.map((product) => {
    const offer = offerForProduct(rules, product, bundleProducts);
    // Keep existing catalog-sale prices; only attach the offer badge
    return offer ? withOffer(product, offer, false) : product;
  });

  for (const product of extras) {
    const id = String(product.id);
    if (seen.has(id) || hasCatalogSale(product)) continue;
    const offer = offerForProduct(rules, product, bundleProducts);
    if (!offer) continue;
    seen.add(id);
    merged.push(withOffer(product, offer, true));
  }

  return merged;
}
