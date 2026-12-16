// app/api/cart/route.ts

import { pool } from "@/core/db";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { webAuthOptions } from "@/core/auth";

/** Country catalog stock for one product (same source as product pages) */
async function getAvailableStock(
  client: any,
  productId: string,
  countryCode: string,
) {
  const res = await client.query(
    `SELECT COALESCE(SUM(spc.quantity), 0)::int AS stock
     FROM store_product_catalog spc
     INNER JOIN store_settings ss ON ss.store_id = spc.store_id
     WHERE spc.product_id = $1
       AND ss.country_code = $2
       AND spc.status = 1`,
    [productId, countryCode],
  );
  return Number(res.rows[0]?.stock || 0);
}

// ✅ GET CART
export async function GET(req: Request) {
  const session = await getServerSession(webAuthOptions);

  if (!session?.user?.id) {
    return NextResponse.json([], { status: 200 });
  }

  const countryCode =
    new URL(req.url).searchParams.get("country")?.trim().toUpperCase() || "NL";

  const client = await pool.connect();

  try {
    const customerId = await getOrCreateCustomer(client, session.user);
    if (!customerId) return NextResponse.json([]);
    // console.log('customerId === ',customerId);

    const cartRes = await client.query(
      `SELECT id FROM store_carts WHERE global_customer_id = $1 LIMIT 1`,
      [customerId],
    );

    if (!cartRes.rowCount) return NextResponse.json([]);

    // LEFT JOIN store_product_images pi ON pi.product_id = p.id AND pi.is_primary = true
    // LEFT JOIN media md ON md.media_id = pi.url::int

    const items = await client.query(
      `
        SELECT 
          sci.product_id,
          sci.quantity,
          p.name AS title,
          p.sku,
          p.slug,
          p.category_id::text AS category_id,
          sci.price::numeric AS base_price,
          p.discount_type,
          p.discount_value,
          p.sale_price,
          p.promo_code,
          c.slug AS category_slug,
          sc.slug AS subcategory_slug,
          img.file_url AS image,
          COALESCE(stock.stock, 0)::int AS stock
        FROM store_cart_items sci
        INNER JOIN store_products p ON p.id = sci.product_id
        LEFT JOIN store_categories c ON c.id = p.category_id
        LEFT JOIN store_subcategories sc ON sc.id = p.subcategory_id
        LEFT JOIN (
          SELECT DISTINCT ON (pi.product_id) 
            pi.product_id, 
            md.file_url
          FROM store_product_images pi
          LEFT JOIN media md ON md.media_id = pi.url::int
          ORDER BY pi.product_id, pi.is_primary DESC, pi.id ASC
        ) img ON img.product_id = p.id
        LEFT JOIN (
          SELECT spc.product_id, SUM(spc.quantity)::int AS stock
          FROM store_product_catalog spc
          INNER JOIN store_settings ss ON ss.store_id = spc.store_id
          WHERE ss.country_code = $2 AND spc.status = 1
          GROUP BY spc.product_id
        ) stock ON stock.product_id = p.id
        WHERE sci.cart_id = $1
      `,
      [cartRes.rows[0].id, countryCode],
    );

    return NextResponse.json(items.rows);
  } finally {
    client.release();
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(webAuthOptions);

  const client = await pool.connect();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { product_id, quantity, price } = body;
  const countryCode = String(body.country || "NL").trim().toUpperCase() || "NL";

  const cartPrice = Number(price);
  if (!product_id || !cartPrice || cartPrice <= 0) {
    return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
  }

  try {
    const customerId = await getOrCreateCustomer(client, session.user);
    if (!customerId) {
      return NextResponse.json({ error: "Customer not found" }, { status: 400 });
    }

    let cartRes = await client.query(
      `SELECT id FROM store_carts WHERE global_customer_id = $1 LIMIT 1`,
      [customerId],
    );

    let cartId;

    if (!cartRes.rowCount) {
      const newCart = await client.query(
        `INSERT INTO store_carts (global_customer_id)
         VALUES ($1)
         RETURNING id`,
        [customerId],
      );

      cartId = newCart.rows[0].id;
    } else {
      cartId = cartRes.rows[0].id;
    }

    // Cap add so cart never goes above available stock
    const stock = await getAvailableStock(client, product_id, countryCode);
    const existingQtyRes = await client.query(
      `SELECT quantity FROM store_cart_items
       WHERE cart_id = $1 AND product_id = $2
       LIMIT 1`,
      [cartId, product_id],
    );
    const currentQty = Number(existingQtyRes.rows[0]?.quantity || 0);
    const room = Math.max(0, stock - currentQty);
    const addQty = Math.min(Math.max(1, Math.floor(Number(quantity) || 1)), room);

    if (addQty < 1) {
      return NextResponse.json(
        { error: "Not enough stock", stock },
        { status: 400 },
      );
    }

    const result = await client.query(
      `INSERT INTO store_cart_items (cart_id, product_id, quantity, price)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (cart_id, product_id)
       DO UPDATE SET quantity = store_cart_items.quantity + EXCLUDED.quantity
       RETURNING *`,
      [cartId, product_id, addQty, cartPrice],
    );

    return NextResponse.json(result.rows[0]);
  } finally {
    client.release();
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(webAuthOptions);

  console.log('Empty Cart Operation session?.user?.id === ',session?.user?.id);

  if (!session?.user?.id) {
    return NextResponse.json({}, { status: 401 });
  }

  let product_id: string | undefined;
  try {
    const body = await req.json().catch(() => ({}));
    product_id = body.product_id;
  } catch {
    product_id = undefined;
  }

  console.log('Empty Cart Operation product_id === ',product_id);


  /* ---------------- FIND CART ---------------- */

  const client = await pool.connect();

  try {
    const customerId = await getOrCreateCustomer(client, session.user);
    if (!customerId) {
      return NextResponse.json({ success: true });
    }

    const cartRes = await client.query(
      `SELECT id FROM store_carts WHERE global_customer_id = $1 LIMIT 1`,
      [customerId],
    );

    if (!cartRes.rowCount) {
      return NextResponse.json({ success: true });
    }

    const cartId = cartRes.rows[0].id;

    /* ---------------- DELETE ITEM OR CLEAR ALL ---------------- */
    if (product_id) {
      // 1. If a specific product_id is provided, delete only that item
      await client.query(
        `DELETE FROM store_cart_items 
         WHERE cart_id = $1 AND product_id = $2`,
        [cartId, product_id],
      );
    } else {
      // 2. 🚀 If NO product_id is provided, clear the ENTIRE cart (for Checkout Clear)
      await client.query(
        `DELETE FROM store_cart_items 
         WHERE cart_id = $1`,
        [cartId],
      );
    }


    return NextResponse.json({ success: true });
  } finally {
    client.release();
  }
}

async function getOrCreateCustomer(client: any, user: any) {
  const email = user?.email?.trim();

  // 1️⃣ Verify whether user.id exists in the `users` table to satisfy fk_user constraint
  let validUserId: string | null = null;
  if (user?.id) {
    const userCheck = await client.query(
      `SELECT id FROM users WHERE id = $1 LIMIT 1`,
      [user.id],
    );
    if (userCheck.rowCount) {
      validUserId = userCheck.rows[0].id;
    }
  }

  // 2️⃣ If user.id doesn't exist (e.g. JWT is from another environment/DB), try finding by email
  if (!validUserId && email) {
    const emailCheck = await client.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    if (emailCheck.rowCount) {
      validUserId = emailCheck.rows[0].id;
    }
  }

  // 3️⃣ Check existing in store_customers
  if (validUserId) {
    const existingByUser = await client.query(
      `SELECT id FROM store_customers WHERE user_id = $1 LIMIT 1`,
      [validUserId],
    );
    if (existingByUser.rowCount) {
      return existingByUser.rows[0].id;
    }
  }

  if (email) {
    const existingByEmail = await client.query(
      `SELECT id, user_id FROM store_customers WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    if (existingByEmail.rowCount) {
      if (validUserId && !existingByEmail.rows[0].user_id) {
        await client.query(
          `UPDATE store_customers SET user_id = $1 WHERE id = $2`,
          [validUserId, existingByEmail.rows[0].id],
        ).catch(() => {});
      }
      return existingByEmail.rows[0].id;
    }
  }

  // 4️⃣ Insert into store_customers
  if (validUserId) {
    const created = await client.query(
      `INSERT INTO store_customers (user_id, email)
       VALUES ($1, $2)
       RETURNING id`,
      [validUserId, email || null],
    );
    return created.rows[0].id;
  }

  // Fallback: If user does not exist in users table at all, create guest customer record with email
  if (email) {
    const created = await client.query(
      `INSERT INTO store_customers (email)
       VALUES ($1)
       RETURNING id`,
      [email],
    );
    return created.rows[0].id;
  }

  return null;
}
