// app/api/create-order/route.tsx

import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/core/db";

import { getServerSession } from "next-auth";
import { webAuthOptions } from "@/core/auth";

import {
  assignNextStore,
  logOrderEvent,
  ORDER_EVENTS,
} from "@/core/order-routing";
import { generateNextOrderNumber } from "@/core/order-routing/order-number";
import { MIN_ORDER_AMOUNT_EUR, roundTax } from "@/lib/commerce/pricing";
import { validatePromo } from "@/app/api/checkout/promo/route";
import { calculateDiscountRules } from "@/lib/commerce/discount-rules";
import { saveOrderDiscounts } from "@/lib/dbactions/order-discounts";
import {
  sendGuestAccountCreatedEmail,
} from "@/core/email-templates";

export async function POST(req: NextRequest) {
  const client = await pool.connect();

  const session = await getServerSession(webAuthOptions);

  const userId = session?.user?.id || null;
  const userEmail = session?.user?.email || null;

  try {
    const body = await req.json();

    const {
      customer,
      shippingAddress,
      cartItems,
      pricing,
      shippingMethod,
      shippingBaseAmount,
      promoCode,
      ruleDiscountEur,
    } = body;

    if (!cartItems?.length) {
      return errorResponse("Cart is empty", "EMPTY_CART");
    }

    // Enforce minimum order in base EUR (ignore converted client pricing)
    const merchandiseSubtotalEur = cartItems.reduce(
      (
        sum: number,
        item: { base_price?: number; price?: number; quantity?: number },
      ) => {
        const unit = Number(item.base_price ?? item.price ?? 0);
        const qty = Number(item.quantity ?? 1);
        return sum + unit * qty;
      },
      0,
    );

    if (merchandiseSubtotalEur < MIN_ORDER_AMOUNT_EUR) {
      return errorResponse(
        `Minimum order amount is €${MIN_ORDER_AMOUNT_EUR.toFixed(2)}. Please add more items to your cart.`,
        "MIN_ORDER_AMOUNT",
      );
    }

    // Re-validate any applied promo code against the server's own view of the
    // order (not the client-submitted discount) before trusting pricing.discount -
    // otherwise a tampered request could claim a discount for a nonexistent or
    // expired code. Full cross-currency amount reconciliation isn't done here
    // (the client's currency conversion rate isn't sent to this route), but a
    // fabricated/invalid code is always rejected outright.
    const promoCodeInput =
      typeof promoCode === "string" ? promoCode.trim() : "";

    if (promoCodeInput) {
      const promoValidation = await validatePromo(
        promoCodeInput,
        merchandiseSubtotalEur,
      );

      if (!promoValidation.valid) {
        return errorResponse(promoValidation.error, "INVALID_PROMO");
      }
    }

    const email = (
      (userId ? userEmail : customer?.email) ||
      customer?.email ||
      body?.email ||
      userEmail ||
      ""
    ).trim().toLowerCase();

    if (!email) {
      return errorResponse(
        "Please provide a valid email address.",
        "MISSING_EMAIL",
      );
    }

    // Extra offer rules are additive. When none are active, this stays 0 and
    // the existing promo / recipe discount path is left unchanged.
    let serverRuleDiscount = 0;
    let appliedRules: {
      id: string;
      name: string;
      rule_type: string;
      amount: number;
      free_qty?: number;
      product_id?: string;
    }[] = [];
    let freeOfferItems: { product_id: string; quantity: number }[] = [];
    try {
      const ruleResult = await calculateDiscountRules({
        items: cartItems.map((item: any) => ({
          id: String(item.id || item.product_id || ""),
          quantity: Number(item.quantity || 0),
          unitPrice: Number(item.base_price ?? item.price ?? 0),
          category_id: item.category_id || null,
        })),
        couponCode: promoCodeInput || null,
        customerId: userId,
        customerEmail: email,
      });
      serverRuleDiscount = Number(ruleResult.amount) || 0;
      appliedRules = ruleResult.applied || [];
      freeOfferItems = ruleResult.freeItems || [];
    } catch (ruleError) {
      console.error("[Discount rules] create-order skipped", ruleError);
      serverRuleDiscount = 0;
      appliedRules = [];
      freeOfferItems = [];
    }
    const clientRuleDiscount = Number(ruleDiscountEur) || 0;

    if (serverRuleDiscount > 0 || clientRuleDiscount > 0) {
      if (Math.abs(serverRuleDiscount - clientRuleDiscount) > 0.05) {
        return errorResponse(
          "The offer discount changed. Please refresh checkout and try again.",
          "DISCOUNT_MISMATCH",
        );
      }
    }

    const { latitude, longitude, country } = shippingAddress;

    if (!latitude || !longitude) {
      return errorResponse(
        "Please enter a valid delivery address.",
        "MISSING_LOCATION",
      );
    }

    await client.query("BEGIN");

    let customer_id: string;
    let guestTempPassword: string | null = null;

    // ====================================================
    // 1️⃣ CUSTOMER
    // ====================================================

    // Determine valid user ID in database (to satisfy foreign key constraint fk_user on store_customers)
    let linkedUserId: string | null = null;

    if (userId) {
      const userCheck = await client.query(
        `SELECT id FROM users WHERE id = $1 LIMIT 1`,
        [userId],
      );
      if (userCheck.rowCount) {
        linkedUserId = userCheck.rows[0].id;
      }
    }

    if (!linkedUserId && email) {
      const emailUserCheck = await client.query(
        `SELECT id FROM users WHERE email = $1 LIMIT 1`,
        [email],
      );
      if (emailUserCheck.rowCount) {
        linkedUserId = emailUserCheck.rows[0].id;
      }
    }

    // Check if customer already exists in store_customers by linkedUserId or email
    const existingCustomer = linkedUserId
      ? await client.query(
          `SELECT id, user_id FROM store_customers WHERE user_id = $1 OR email = $2 LIMIT 1`,
          [linkedUserId, email],
        )
      : await client.query(
          `SELECT id, user_id FROM store_customers WHERE email = $1 LIMIT 1`,
          [email],
        );

    // If user profile doesn't exist in users table at all, automatically create account
    if (!linkedUserId) {
      const bcrypt = require("bcryptjs");
      const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
      let tempPassword = "AS";
      for (let i = 0; i < 8; i++) {
        tempPassword += chars.charAt(
          Math.floor(Math.random() * chars.length),
        );
      }
      const hash = await bcrypt.hash(tempPassword, 10);
      const fullName =
        [customer?.firstName, customer?.lastName]
          .filter(Boolean)
          .join(" ")
          .trim() || null;

      const newUser = await client.query(
        `INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) RETURNING id`,
        [email, hash, fullName],
      );
      linkedUserId = newUser.rows[0].id;
      guestTempPassword = tempPassword;
    }

    if (existingCustomer.rowCount) {
      customer_id = existingCustomer.rows[0].id;

      // Update names, phone, and linked user_id if provided
      const updateFirstName = customer?.firstName?.trim() || "";
      const updateLastName = customer?.lastName?.trim() || "";
      const updatePhone = customer?.phone?.trim() || "";

      await client.query(
        `UPDATE store_customers 
         SET first_name = COALESCE(NULLIF($1, ''), first_name),
             last_name = COALESCE(NULLIF($2, ''), last_name),
             phone = COALESCE(NULLIF($3, ''), phone),
             user_id = COALESCE($4, user_id)
         WHERE id = $5`,
        [updateFirstName, updateLastName, updatePhone || null, linkedUserId, customer_id],
      );

      // Also ensure users.name is updated if empty
      if (linkedUserId && (updateFirstName || updateLastName)) {
        const fullName = [updateFirstName, updateLastName].filter(Boolean).join(" ").trim();
        if (fullName) {
          await client.query(
            `UPDATE users SET name = COALESCE(NULLIF(name, ''), $1) WHERE id = $2 AND (name IS NULL OR TRIM(name) = '')`,
            [fullName, linkedUserId],
          ).catch(() => {});
        }
      }
    } else {
      // Customer row doesn't exist yet. Create and link.
      const result = await client.query(
        `
          INSERT INTO store_customers 
          (user_id, first_name, last_name, email, phone, city, postcode)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id
        `,
        [
          linkedUserId,
          customer?.firstName || "",
          customer?.lastName || "",
          email,
          customer?.phone || null,
          shippingAddress?.city || null,
          shippingAddress?.postal_code || null,
        ],
      );
      customer_id = result.rows[0].id;
    }

    // ====================================================
    // 2️⃣ ADDRESS (prevent duplicate insertion)
    // ====================================================

    const existingAddressCheck = await client.query(
      `
        SELECT id FROM store_customer_addresses
        WHERE customer_id = $1
          AND LOWER(TRIM(address_line1)) = LOWER(TRIM($2))
          AND LOWER(TRIM(COALESCE(address_line2, ''))) = LOWER(TRIM(COALESCE($3, '')))
          AND LOWER(TRIM(COALESCE(postal_code, ''))) = LOWER(TRIM(COALESCE($4, '')))
          AND LOWER(TRIM(COALESCE(city, ''))) = LOWER(TRIM(COALESCE($5, '')))
          AND LOWER(TRIM(COALESCE(country, ''))) = LOWER(TRIM(COALESCE($6, '')))
        LIMIT 1
      `,
      [
        customer_id,
        shippingAddress.address_line1 || "",
        shippingAddress.address_line2 || "",
        shippingAddress.postal_code || "",
        shippingAddress.city || "",
        shippingAddress.country || "",
      ],
    );

    if (existingAddressCheck.rowCount === 0) {
      await client.query(
        `
          INSERT INTO store_customer_addresses
          (
            customer_id,
            label,
            address_line1,
            address_line2,
            city,
            state,
            postal_code,
            country,
            latitude,
            longitude
          )
          VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10
          )
        `,
        [
          customer_id,
          "Home",
          shippingAddress.address_line1,
          shippingAddress.address_line2 || null,
          shippingAddress.city,
          shippingAddress.state || null,
          shippingAddress.postal_code,
          shippingAddress.country,
          latitude,
          longitude,
        ],
      );
    }

    // ====================================================
    // 3️⃣ VALIDATE PRODUCTS EXIST (before creating order)
    // ====================================================

    const normalizedItems = cartItems.map((item: any) => ({
      ...item,
      id: item.id || item.product_id,
    }));

    const productIds = normalizedItems
      .map((item: any) => item.id)
      .filter(Boolean);

    const existing = await client.query(
      `SELECT id::text AS id FROM store_products WHERE id = ANY($1::uuid[])`,
      [productIds],
    );

    const existingIds = new Set(
      existing.rows.map((r: { id: string }) => r.id.toLowerCase()),
    );

    const missing = normalizedItems.filter(
      (item: any) => !existingIds.has(String(item.id).toLowerCase()),
    );

    if (missing.length) {
      await client.query("ROLLBACK");
      return errorResponse(
        "Some products in your cart are outdated. Please clear your cart and add them again.",
        "INVALID_PRODUCTS",
      );
    }

    // ====================================================
    // 4️⃣ CREATE ORDER
    // ====================================================

    const orderNumber = await generateNextOrderNumber(client);

    const orderResult = await client.query(
      `
        INSERT INTO store_orders
        (
          order_number,
          customer_id,
          customer_email,

          order_status,
          routing_status,
          fulfillment_status,
          payment_status,

          subtotal,
          discount_amount,
          shipping_amount,
          tax_amount,
          total_amount,

          shipping_address_line1,
          shipping_address_line2,
          shipping_city,
          shipping_state,
          shipping_postal_code,
          shipping_country,

          shipping_latitude,
          shipping_longitude,
          shipping_provider
        )

        VALUES
        (
          $1,$2,$3,
          'pending',
          'pending',
          'pending',
          'pending',

          $4,$5,$6,$7,$8,

          $9,$10,$11,$12,$13,$14,

          $15,$16,$17
        )

        RETURNING *
      `,
      [
        orderNumber,
        customer_id,
        email,

        pricing.subtotal,
        pricing.discount,
        pricing.shipping,
        pricing.tax_amount || pricing.tax || 0,
        pricing.total,

        shippingAddress.address_line1,
        shippingAddress.address_line2,
        shippingAddress.city,
        shippingAddress.state,
        shippingAddress.postal_code,
        shippingAddress.country,

        latitude,
        longitude,
        shippingMethod || "Standard Delivery",
      ],
    );

    const order = orderResult.rows[0];
    const order_id = order.id;

    // Save which offers were used so the store can see them later.
    // A save failure must not roll back the order itself.
    if (appliedRules.length) {
      await client.query("SAVEPOINT order_discounts");
      try {
        await saveOrderDiscounts(client, order_id, appliedRules);
        await client.query("RELEASE SAVEPOINT order_discounts");
      } catch (discountSaveError) {
        await client.query("ROLLBACK TO SAVEPOINT order_discounts");
        console.error("[Discount rules] offer save skipped", discountSaveError);
      }
    }

    // ====================================================
    // 5️⃣ CREATE ORDER ITEMS
    // ====================================================

    // 🌟 Fetch tax rules directly on the backend to evaluate accurate item rates
    const taxRulesResult = await client.query(
      `SELECT category_id, tax_rate FROM platform_tax_rules`,
    );
    const taxRules = taxRulesResult.rows;

    // Find Global Rule fallback if any (where category_id is null)
    const globalRule = taxRules.find((r) => r.category_id === null);
    const globalRate = globalRule
      ? parseFloat(globalRule.tax_rate) / 100
      : 0.21;

    for (const item of normalizedItems) {
      const base_price = Number(item.base_price || 0);
      const quantity = Number(item.quantity || 1);
      const itemGrossTotal = base_price * quantity;

      // Find item category specific rule match
      const matchingRule = taxRules.find(
        (r) => r.category_id === item.category_id,
      );
      const activeRate = matchingRule
        ? parseFloat(matchingRule.tax_rate) / 100
        : globalRate;

      // Extract embedded tax amount from the gross price: Gross - (Gross / (1 + Rate))
      const extractedTaxAmount = roundTax(
        itemGrossTotal - itemGrossTotal / (1 + activeRate),
      );

      await client.query(
        `
        INSERT INTO store_order_items
        (
          order_id,
          product_id,
          quantity,
          fulfilled_quantity,
          price,
          status,
          exchange_rate,
          tax_rate,
          tax_amount
        )
        VALUES ($1,$2,$3,0,$4,'pending', $5, $6, $7)
      `,
        [
          order_id,
          item.id,
          quantity,
          base_price,
          Number(item.exchange_rate ?? 1.0), // Default safely to 1.0 if missing
          activeRate,
          extractedTaxAmount,
        ],
      );
    }

    // Buy X Get Y Free sends extra bags. They are packed at €0 and do not
    // change the amount the customer already paid.
    const freeQtyByProduct = new Map<string, number>();
    for (const free of freeOfferItems) {
      const productId = String(free.product_id || "");
      const freeQty = Number(free.quantity || 0);
      if (!productId || freeQty <= 0) continue;
      freeQtyByProduct.set(
        productId,
        (freeQtyByProduct.get(productId) || 0) + freeQty,
      );
    }

    for (const [productId, freeQty] of freeQtyByProduct) {
      const paid = normalizedItems.find(
        (item: any) => String(item.id) === productId,
      );
      if (!paid) continue;

      const matchingRule = taxRules.find(
        (r) => r.category_id === paid.category_id,
      );
      const activeRate = matchingRule
        ? parseFloat(matchingRule.tax_rate) / 100
        : globalRate;

      await client.query(
        `
        INSERT INTO store_order_items
        (
          order_id,
          product_id,
          quantity,
          fulfilled_quantity,
          price,
          status,
          exchange_rate,
          tax_rate,
          tax_amount
        )
        VALUES ($1,$2,$3,0,0,'pending', $4, $5, 0)
      `,
        [
          order_id,
          productId,
          freeQty,
          Number(paid.exchange_rate ?? 1.0),
          activeRate,
        ],
      );
    }

    if (promoCodeInput) {
      await client.query(
        `UPDATE store_promo_codes SET usage_count = usage_count + 1 WHERE UPPER(code) = UPPER($1)`,
        [promoCodeInput],
      );
    }

    // ====================================================
    // 6️⃣ ROUTE ORDER
    // ====================================================

    // await assignNextStore(client, order_id);

    // ====================================================
    // 7️⃣ EVENT LOG
    // ====================================================

    /* await logOrderEvent(client, {
      orderId: order_id,
      eventType: ORDER_EVENTS.ASSIGNED,
      message:
        "Order created and routing started",
      metadata: {
        customer_id,
        item_count: cartItems.length,
      },
    }); */

    const offerSummary = appliedRules
      .map(
        (rule) =>
          rule.rule_type === "buy_x_get_y" && Number(rule.amount) <= 0
            ? `${rule.name} (${rule.rule_type}) +${Number(rule.free_qty || 0)} free`
            : `${rule.name} (${rule.rule_type}) -€${Number(rule.amount).toFixed(2)}`,
      )
      .join("; ");

    await logOrderEvent(client, {
      orderId: order_id,
      eventType: ORDER_EVENTS.CREATED,
      message: offerSummary
        ? `Order authorization records generated. Awaiting confirmation of client transaction settlement. Offers: ${offerSummary}`
        : "Order authorization records generated. Awaiting confirmation of client transaction settlement.",
      metadata: {
        item_count: cartItems.length,
        offers: appliedRules,
        customer: {
          firstName: customer?.firstName || "",
          lastName: customer?.lastName || "",
          email: email,
          phone: customer?.phone || "",
        },
        ...(guestTempPassword
          ? { guest_temp_password: guestTempPassword }
          : {}),
      },
    });

    await client.query("COMMIT");

    if (guestTempPassword) {
      await pool
        .query(
          `UPDATE store_orders SET guest_temp_password = $1 WHERE id = $2`,
          [guestTempPassword, order_id],
        )
        .catch(() => {});
    }

    /* if (guestTempPassword) {
      // Guest order: Send account creation email (with password & login link)
      const emailResult = await sendGuestAccountCreatedEmail({
        email,
        password: guestTempPassword,
        firstName: customer?.firstName,
      });

      if (!emailResult.success) {
        console.error(
          "[Guest Account Email Failed]",
          email,
          emailResult.error,
        );
      }
    } */

    return NextResponse.json({
      success: true,
      orderId: order_id,
      orderNumber: order.order_number,
      routingStatus: "unrouted",
      orderStatus: "pending",
    });

    // ====================================================
    // 8️⃣ FETCH FINAL ROUTED ORDER
    // ====================================================

    /* 
    const finalOrder = await client.query(
      `
      SELECT
        id,
        order_number,
        current_store_id,
        routing_status,
        fulfillment_status,
        order_status
      FROM store_orders
      WHERE id = $1
    `,
      [order_id],
    );

    return NextResponse.json({
      success: true,

      orderId: order_id,

      orderNumber:
        finalOrder.rows[0].order_number,

      currentStoreId:
        finalOrder.rows[0].current_store_id,

      routingStatus:
        finalOrder.rows[0].routing_status,

      fulfillmentStatus:
        finalOrder.rows[0]
          .fulfillment_status,

      orderStatus:
        finalOrder.rows[0].order_status,
    }); */
  } catch (error: any) {
    await client.query("ROLLBACK");

    console.error("Create order error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error.message || "Order creation failed",
      },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}

// ====================================================
// ERROR RESPONSE
// ====================================================

const errorResponse = (message: string, code: string, status = 400) => {
  return NextResponse.json(
    {
      success: false,
      error: message,
      code,
    },
    { status },
  );
};