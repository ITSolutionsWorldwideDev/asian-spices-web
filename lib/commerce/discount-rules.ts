import { pool } from "@/core/db";
import {
  loadBundleProductLinks,
  type BundleProductLink,
} from "@/lib/commerce/bundle-products";

export type DiscountRuleCartItem = {
  id: string;
  quantity: number;
  unitPrice: number;
  category_id?: string | null;
};

export type DiscountRuleContext = {
  items: DiscountRuleCartItem[];
  couponCode?: string | null;
  customerId?: string | null;
  customerEmail?: string | null;
  customerType?: string | null;
};

type LoadedRule = {
  id: string;
  name: string;
  rule_type: string;
  starts_at: string | null;
  ends_at: string | null;
  amount_type: string | null;
  amount_value: number | null;
  customer_scope: string;
  customer_type: string | null;
  customer_id: string | null;
  coupon_code: string | null;
  min_order_amount: number;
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

function money(value: number) {
  return Math.round(Math.max(0, value) * 100) / 100;
}

function itemMatches(rule: LoadedRule, item: DiscountRuleCartItem) {
  if (rule.target_scope === "all") return true;
  if (rule.target_scope === "products") {
    return rule.product_ids.includes(String(item.id));
  }
  if (rule.target_scope === "categories") {
    return !!item.category_id && rule.category_ids.includes(String(item.category_id));
  }
  return false;
}

function eligibleItems(rule: LoadedRule, items: DiscountRuleCartItem[]) {
  return items.filter((item) => itemMatches(rule, item) && item.quantity > 0 && item.unitPrice > 0);
}

async function isFirstOrder(customerId?: string | null, email?: string | null) {
  if (!customerId && !email) return true;

  const result = await pool.query(
    `
    SELECT 1
    FROM store_orders
    WHERE ($1::uuid IS NOT NULL AND customer_id = $1)
       OR ($2 <> '' AND LOWER(customer_email) = LOWER($2))
    LIMIT 1
    `,
    [customerId || null, email || ""],
  );

  return result.rowCount === 0;
}

async function resolveCustomer(context: DiscountRuleContext) {
  if (context.customerId || context.customerEmail) {
    const result = await pool.query(
      `
      SELECT id::text AS id, customer_type, email
      FROM store_customers
      WHERE ($1::uuid IS NOT NULL AND (id = $1 OR user_id = $1))
         OR ($2 <> '' AND LOWER(email) = LOWER($2))
      LIMIT 1
      `,
      [context.customerId || null, context.customerEmail || ""],
    );
    const row = result.rows[0];
    return {
      customerId: row?.id || context.customerId || null,
      customerType: row?.customer_type || context.customerType || "B2C",
      email: row?.email || context.customerEmail || null,
    };
  }

  return {
    customerId: null,
    customerType: context.customerType || "B2C",
    email: null,
  };
}

async function loadActiveRules(): Promise<LoadedRule[]> {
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
      ...row,
      amount_value: row.amount_value != null ? Number(row.amount_value) : null,
      min_order_amount: Number(row.min_order_amount || 0),
      buy_qty: row.buy_qty != null ? Number(row.buy_qty) : null,
      get_qty: row.get_qty != null ? Number(row.get_qty) : null,
      get_discount_percent:
        row.get_discount_percent != null ? Number(row.get_discount_percent) : null,
      required_qty: row.required_qty != null ? Number(row.required_qty) : null,
      deal_price: row.deal_price != null ? Number(row.deal_price) : null,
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

export type AppliedDiscountRule = {
  id: string;
  name: string;
  rule_type: string;
  amount: number;
  free_qty?: number;
  product_id?: string;
};

export type FreeOfferItem = {
  product_id: string;
  quantity: number;
  rule_id: string;
  rule_name: string;
};

export type BundleNotice = {
  rule_id: string;
  rule_name: string;
  complete: boolean;
  applied: boolean;
  products: Array<BundleProductLink & { in_cart: boolean }>;
  missing: BundleProductLink[];
};

function freeUnitsForItem(buy: number, get: number, quantity: number) {
  if (buy <= 0 || get <= 0 || quantity < buy) return 0;
  return Math.floor(quantity / buy) * get;
}

function lineAmount(
  rule: LoadedRule,
  items: DiscountRuleCartItem[],
  remaining: Map<string, number>,
) {
  const usable = eligibleItems(rule, items)
    .map((item) => ({
      ...item,
      quantity: Math.min(item.quantity, remaining.get(item.id) ?? item.quantity),
    }))
    .filter((item) => item.quantity > 0);

  if (!usable.length) return 0;

  // Simple % / euro / sale-price discounts stay on the product catalog fields.
  if (rule.rule_type === "simple") {
    return 0;
  }

  if (rule.rule_type === "quantity_tier") {
    let discount = 0;
    for (const item of usable) {
      const tier = [...rule.tiers]
        .filter((entry) => item.quantity >= entry.min_qty)
        .sort((a, b) => b.min_qty - a.min_qty)[0];
      if (!tier) continue;
      discount += item.unitPrice * item.quantity * (tier.discount_percent / 100);
    }
    return money(discount);
  }

  if (rule.rule_type === "buy_x_get_y") {
    const buy = Number(rule.buy_qty || 0);
    const get = Number(rule.get_qty || 0);
    const percent = Number(rule.get_discount_percent ?? 100);
    if (buy <= 0 || get <= 0) return 0;
    // Free bags are sent extra. They do not reduce the price.
    if (percent >= 100) return 0;
    let discount = 0;
    for (const item of usable) {
      const discountedUnits = Math.min(
        item.quantity,
        Math.floor(item.quantity / buy) * get,
      );
      discount += discountedUnits * item.unitPrice * (percent / 100);
    }
    return money(discount);
  }

  // if (rule.rule_type === "n_for_price" || rule.rule_type === "build_your_own") {
  if (rule.rule_type === "n_for_price") {
    const needed = Number(rule.required_qty || 0);
    const dealPrice = Number(rule.deal_price || 0);
    if (needed < 2) return 0;
    const units = usable
      .flatMap((item) => Array.from({ length: item.quantity }, () => item.unitPrice))
      .sort((a, b) => b - a);
    const groups = Math.floor(units.length / needed);
    let discount = 0;
    for (let i = 0; i < groups; i++) {
      const slice = units.slice(i * needed, i * needed + needed);
      const regular = slice.reduce((sum, price) => sum + price, 0);
      discount += Math.max(0, regular - dealPrice);
    }
    return money(discount);
  }

  if (rule.rule_type === "bundle") {
    if (rule.product_ids.length < 2) return 0;
    const present = rule.product_ids.every((productId) =>
      usable.some((item) => item.id === productId && item.quantity > 0),
    );
    if (!present) return 0;
    const bundleItems = rule.product_ids.map(
      (productId) => usable.find((item) => item.id === productId)!,
    );
    const sets = Math.min(...bundleItems.map((item) => item.quantity));
    const regular = bundleItems.reduce(
      (sum, item) => sum + item.unitPrice * sets,
      0,
    );
    if (rule.deal_price != null) {
      return money(Math.max(0, regular - Number(rule.deal_price) * sets));
    }
    if (rule.amount_type === "percentage") {
      return money(regular * ((rule.amount_value || 0) / 100));
    }
    if (rule.amount_type === "fixed") {
      return money(Math.min(regular, Number(rule.amount_value || 0) * sets));
    }
  }

  return 0;
}

export async function calculateDiscountRules(context: DiscountRuleContext) {
  const items = (context.items || []).map((item) => ({
    id: String(item.id),
    quantity: Number(item.quantity || 0),
    unitPrice: Number(item.unitPrice || 0),
    category_id: item.category_id || null,
  }));

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  const empty = {
    amount: 0,
    applied: [] as AppliedDiscountRule[],
    freeItems: [] as FreeOfferItem[],
    bundleNotices: [] as BundleNotice[],
  };

  if (subtotal <= 0) return empty;

  const rules = await loadActiveRules();
  if (!rules.length) return empty;

  const customer = await resolveCustomer(context);
  const firstOrder = await isFirstOrder(customer.customerId, customer.email);
  const now = new Date();
  const coupon = (context.couponCode || "").trim().toUpperCase();
  const remaining = new Map(items.map((item) => [item.id, item.quantity]));
  const applied: AppliedDiscountRule[] = [];
  const freeItems: FreeOfferItem[] = [];
  const bundleNotices: BundleNotice[] = [];
  const bundleProducts = await loadBundleProductLinks(
    rules
      .filter((rule) => rule.rule_type === "bundle")
      .flatMap((rule) => rule.product_ids),
  );
  const cartIds = new Set(
    items.filter((item) => item.quantity > 0).map((item) => item.id),
  );
  let total = 0;

  const ordered = [...rules].sort((a, b) => {
    const rank = (type: string) =>
      type === "bundle" || /* type === "build_your_own" || */ type === "n_for_price"
        ? 1
        : type === "buy_x_get_y"
          ? 2
          : type === "quantity_tier"
            ? 3
            : 4;
    return rank(a.rule_type) - rank(b.rule_type);
  });

  for (const rule of ordered) {
    if (rule.starts_at && new Date(rule.starts_at) > now) continue;
    if (rule.ends_at && new Date(rule.ends_at) < now) continue;
    if (rule.min_order_amount && subtotal < Number(rule.min_order_amount)) continue;
    if (rule.coupon_code && rule.coupon_code.toUpperCase() !== coupon) continue;
    if (rule.customer_scope === "first_order" && !firstOrder) continue;
    if (
      rule.customer_scope === "customer_type" &&
      String(rule.customer_type || "").toUpperCase() !==
        String(customer.customerType || "B2C").toUpperCase()
    ) {
      continue;
    }
    if (
      rule.customer_scope === "customer" &&
      String(rule.customer_id || "") !== String(customer.customerId || "")
    ) {
      continue;
    }

    const matched = eligibleItems(rule, items)
      .map((item) => ({
        ...item,
        quantity: Math.min(item.quantity, remaining.get(item.id) ?? item.quantity),
      }))
      .filter((item) => item.quantity > 0);

    const percent = Number(rule.get_discount_percent ?? 100);
    if (rule.rule_type === "buy_x_get_y" && percent >= 100) {
      const buy = Number(rule.buy_qty || 0);
      const get = Number(rule.get_qty || 0);

      for (const item of matched) {
        const freeQty = freeUnitsForItem(buy, get, item.quantity);
        if (freeQty <= 0) continue;
        freeItems.push({
          product_id: item.id,
          quantity: freeQty,
          rule_id: rule.id,
          rule_name: rule.name,
        });
        applied.push({
          id: rule.id,
          name: rule.name,
          rule_type: rule.rule_type,
          amount: 0,
          free_qty: freeQty,
          product_id: item.id,
        });
        remaining.set(item.id, 0);
      }

      continue;
    }

    const amount = Math.min(
      lineAmount(rule, items, remaining),
      Math.max(0, subtotal - total),
    );

    if (rule.rule_type === "bundle") {
      const products = rule.product_ids
        .map((productId) => {
          const product = bundleProducts.get(productId);
          if (!product) return null;
          return { ...product, in_cart: cartIds.has(productId) };
        })
        .filter((product): product is BundleProductLink & { in_cart: boolean } =>
          Boolean(product),
        );
      const missing = products.filter((product) => !product.in_cart);
      if (products.some((product) => product.in_cart)) {
        bundleNotices.push({
          rule_id: rule.id,
          rule_name: rule.name,
          complete: missing.length === 0,
          applied: amount > 0,
          products,
          missing,
        });
      }
    }

    if (amount <= 0) continue;

    applied.push({ id: rule.id, name: rule.name, rule_type: rule.rule_type, amount });
    total += amount;

    for (const item of matched) {
      remaining.set(item.id, 0);
    }
  }

  return {
    amount: money(Math.min(total, subtotal)),
    applied,
    freeItems,
    bundleNotices,
  };
}
