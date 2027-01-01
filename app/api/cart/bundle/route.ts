import { pool } from "@/core/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { webAuthOptions } from "@/core/auth";

const BUNDLE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadBundleProductIds(
  client: any,
  bundleId: string,
): Promise<string[] | null> {
  if (!BUNDLE_ID.test(bundleId)) return null;

  const res = await client.query(
    `SELECT r.starts_at, r.ends_at, r.coupon_code, r.customer_scope,
            ARRAY(
              SELECT DISTINCT p.id::text
              FROM discount_rule_targets t
              INNER JOIN store_products p ON p.id = t.product_id
              WHERE t.rule_id = r.id
                AND t.product_id IS NOT NULL
                AND p.status = 1
            ) AS product_ids
     FROM discount_rules r
     WHERE r.id = $1
       AND r.status = 1
       AND r.rule_type = 'bundle'
     LIMIT 1`,
    [bundleId],
  );
  if (!res.rowCount) return null;

  const rule = res.rows[0];
  const now = new Date();
  if (rule.starts_at && new Date(rule.starts_at) > now) return null;
  if (rule.ends_at && new Date(rule.ends_at) < now) return null;
  if (rule.coupon_code) return null;
  if ((rule.customer_scope || "all") !== "all") return null;

  // Database rows are untyped, so convert each id to a string before using it.
  const rawIds = Array.isArray(rule.product_ids) ? rule.product_ids : [];
  const productIds: string[] = [];
  for (const rawId of rawIds) {
    const productId = String(rawId);
    if (!productIds.includes(productId)) {
      productIds.push(productId);
    }
  }
  return productIds.length >= 2 ? productIds : null;
}

async function getOrCreateCustomer(client: any, user: any) {
  const email = user?.email?.trim();
  let validUserId: string | null = null;

  if (user?.id) {
    const userCheck = await client.query(
      `SELECT id FROM users WHERE id = $1 LIMIT 1`,
      [user.id],
    );
    if (userCheck.rowCount) validUserId = userCheck.rows[0].id;
  }

  if (!validUserId && email) {
    const emailCheck = await client.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    if (emailCheck.rowCount) validUserId = emailCheck.rows[0].id;
  }

  if (validUserId) {
    const existingByUser = await client.query(
      `SELECT id FROM store_customers WHERE user_id = $1 LIMIT 1`,
      [validUserId],
    );
    if (existingByUser.rowCount) return existingByUser.rows[0].id;
  }

  if (email) {
    const existingByEmail = await client.query(
      `SELECT id, user_id FROM store_customers WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    if (existingByEmail.rowCount) return existingByEmail.rows[0].id;
  }

  if (validUserId) {
    const created = await client.query(
      `INSERT INTO store_customers (user_id, email)
       VALUES ($1, $2)
       RETURNING id`,
      [validUserId, email || null],
    );
    return created.rows[0].id;
  }

  if (email) {
    const created = await client.query(
      `INSERT INTO store_customers (email) VALUES ($1) RETURNING id`,
      [email],
    );
    return created.rows[0].id;
  }

  return null;
}

async function getCartId(client: any, customerId: string) {
  const cartRes = await client.query(
    `SELECT id FROM store_carts WHERE global_customer_id = $1 LIMIT 1`,
    [customerId],
  );
  if (cartRes.rowCount) return cartRes.rows[0].id;

  const created = await client.query(
    `INSERT INTO store_carts (global_customer_id) VALUES ($1) RETURNING id`,
    [customerId],
  );
  return created.rows[0].id;
}

async function resolveCartId(client: any, user: any) {
  if (user?.id) {
    const existing = await client.query(
      `SELECT cart.id AS cart_id
       FROM store_customers sc
       INNER JOIN store_carts cart ON cart.global_customer_id = sc.id
       WHERE sc.user_id = $1
       LIMIT 1`,
      [user.id],
    );
    if (existing.rowCount) return existing.rows[0].cart_id as string;
  }

  const customerId = await getOrCreateCustomer(client, user);
  if (!customerId) return null;
  return getCartId(client, customerId);
}

async function loadCartState(
  client: any,
  cartId: string,
  productIds: string[],
  countryCode: string,
) {
  const quantities = new Map<string, number>();
  const stocks = new Map<string, { catalogRows: number; stock: number }>();
  for (const productId of productIds) {
    quantities.set(productId, 0);
    stocks.set(productId, { catalogRows: 0, stock: 0 });
  }
  if (!productIds.length) return { quantities, stocks };

  const res = await client.query(
    `SELECT ids.id::text AS id,
            COALESCE(sci.quantity, 0)::int AS quantity,
            COALESCE(stock.catalog_rows, 0)::int AS catalog_rows,
            COALESCE(stock.stock, 0)::int AS stock
     FROM unnest($1::uuid[]) AS ids(id)
     LEFT JOIN store_cart_items sci
       ON sci.cart_id = $2
      AND sci.product_id = ids.id
     LEFT JOIN (
       SELECT spc.product_id,
              COUNT(*)::int AS catalog_rows,
              COALESCE(SUM(spc.quantity), 0)::int AS stock
       FROM store_product_catalog spc
       INNER JOIN store_settings ss ON ss.store_id = spc.store_id
       WHERE spc.product_id = ANY($1::uuid[])
         AND ss.country_code = $3
         AND spc.status = 1
       GROUP BY spc.product_id
     ) stock ON stock.product_id = ids.id`,
    [productIds, cartId, countryCode],
  );

  for (const row of res.rows) {
    const id = String(row.id);
    quantities.set(id, Number(row.quantity || 0));
    stocks.set(id, {
      catalogRows: Number(row.catalog_rows || 0),
      stock: Number(row.stock || 0),
    });
  }
  return { quantities, stocks };
}

async function writeQuantities(
  client: any,
  cartId: string,
  rows: { productId: string; quantity: number; price: number }[],
) {
  const removeIds = rows
    .filter((row) => row.quantity <= 0)
    .map((row) => row.productId);
  const keep = rows.filter((row) => row.quantity > 0);

  if (removeIds.length) {
    await client.query(
      `DELETE FROM store_cart_items
       WHERE cart_id = $1
         AND product_id = ANY($2::uuid[])`,
      [cartId, removeIds],
    );
  }

  if (!keep.length) return;

  await client.query(
    `INSERT INTO store_cart_items (cart_id, product_id, quantity, price)
     SELECT $1, item.product_id, item.quantity, item.price
     FROM unnest($2::uuid[], $3::int[], $4::numeric[])
       AS item(product_id, quantity, price)
     ON CONFLICT (cart_id, product_id)
     DO UPDATE SET quantity = EXCLUDED.quantity`,
    [
      cartId,
      keep.map((row) => row.productId),
      keep.map((row) => row.quantity),
      keep.map((row) => row.price),
    ],
  );
}

async function readBody(req: Request) {
  const session = await getServerSession(webAuthOptions);
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const body = await req.json().catch(() => ({}));
  const bundleId = String(body.bundle_id || "");
  const countryCode = String(body.country || "NL").trim().toUpperCase() || "NL";
  return { session, body, bundleId, countryCode };
}

export async function POST(req: Request) {
  const loaded = await readBody(req);
  if ("error" in loaded && loaded.error) return loaded.error;

  const { session, body, bundleId, countryCode } = loaded as Exclude<
    Awaited<ReturnType<typeof readBody>>,
    { error: NextResponse }
  >;
  const addSets = Math.max(1, Math.floor(Number(body.quantity) || 1));
  const prices = body.prices && typeof body.prices === "object" ? body.prices : {};
  const client = await pool.connect();

  try {
    const productIds = await loadBundleProductIds(client, bundleId);
    if (!productIds) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
    }

    const cartId = await resolveCartId(client, session.user);
    if (!cartId) {
      return NextResponse.json({ error: "Customer not found" }, { status: 400 });
    }

    await client.query("BEGIN");
    const { quantities, stocks } = await loadCartState(
      client,
      cartId,
      productIds,
      countryCode,
    );

    const rows = [];
    for (const productId of productIds) {
      const price = Number(prices[productId]);
      if (!price || price <= 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "A bundle product has no price." },
          { status: 400 },
        );
      }

      const nextQty = (quantities.get(productId) || 0) + addSets;
      const stock = stocks.get(productId) || { catalogRows: 0, stock: 0 };
      if (stock.catalogRows > 0 && nextQty > stock.stock) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "A bundle product does not have enough stock." },
          { status: 400 },
        );
      }

      rows.push({ productId, quantity: nextQty, price });
    }
    await writeQuantities(client, cartId, rows);

    await client.query("COMMIT");
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[Cart bundle]", error);
    return NextResponse.json({ error: "Could not add bundle" }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PATCH(req: Request) {
  const loaded = await readBody(req);
  if ("error" in loaded && loaded.error) return loaded.error;

  const { session, body, bundleId, countryCode } = loaded as Exclude<
    Awaited<ReturnType<typeof readBody>>,
    { error: NextResponse }
  >;
  const nextSets = Math.max(0, Math.floor(Number(body.quantity) || 0));
  const prices = body.prices && typeof body.prices === "object" ? body.prices : {};
  const client = await pool.connect();

  try {
    const productIds = await loadBundleProductIds(client, bundleId);
    if (!productIds) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
    }

    const cartId = await resolveCartId(client, session.user);
    if (!cartId) {
      return NextResponse.json({ error: "Customer not found" }, { status: 400 });
    }

    await client.query("BEGIN");
    const { quantities, stocks } = await loadCartState(
      client,
      cartId,
      productIds,
      countryCode,
    );
    const currentSets = Math.min(
      ...productIds.map((productId) => quantities.get(productId) || 0),
    );

    const rows = [];
    for (const productId of productIds) {
      const qty = quantities.get(productId) || 0;
      const nextQty = Math.max(0, qty - currentSets + nextSets);
      const stock = stocks.get(productId) || { catalogRows: 0, stock: 0 };
      if (stock.catalogRows > 0 && nextQty > stock.stock) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "A bundle product does not have enough stock." },
          { status: 400 },
        );
      }

      const price = Number(prices[productId] || 0);
      rows.push({
        productId,
        quantity: nextQty,
        price: price > 0 ? price : 1,
      });
    }
    await writeQuantities(client, cartId, rows);

    await client.query("COMMIT");
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[Cart bundle]", error);
    return NextResponse.json({ error: "Could not update bundle" }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(req: Request) {
  const loaded = await readBody(req);
  if ("error" in loaded && loaded.error) return loaded.error;

  const { session, bundleId } = loaded as Exclude<
    Awaited<ReturnType<typeof readBody>>,
    { error: NextResponse }
  >;
  const client = await pool.connect();

  try {
    const productIds = await loadBundleProductIds(client, bundleId);
    if (!productIds) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
    }

    const cartId = await resolveCartId(client, session.user);
    if (!cartId) {
      return NextResponse.json({ success: true });
    }

    await client.query("BEGIN");
    const { quantities } = await loadCartState(client, cartId, productIds, "NL");
    const currentSets = Math.min(
      ...productIds.map((productId) => quantities.get(productId) || 0),
    );

    await writeQuantities(
      client,
      cartId,
      productIds.map((productId) => ({
        productId,
        quantity: Math.max(0, (quantities.get(productId) || 0) - currentSets),
        price: 1,
      })),
    );

    await client.query("COMMIT");
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[Cart bundle]", error);
    return NextResponse.json({ error: "Could not remove bundle" }, { status: 500 });
  } finally {
    client.release();
  }
}
