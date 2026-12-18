import { createHash } from "crypto";
import type { NextRequest } from "next/server";
import { pool } from "@/core/db";
import type { MetaCapiEventInput, MetaUserDataInput } from "@/types/meta";

const META_GRAPH_VERSION = "v21.0";
const DEFAULT_CURRENCY = "EUR";

// Common full-name fallback map in case an address stores country name instead of 2-letter ISO code
const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  netherlands: "nl",
  "the netherlands": "nl",
  nederland: "nl",
  belgium: "be",
  belgie: "be",
  belgië: "be",
  germany: "de",
  deutschland: "de",
  france: "fr",
  "united kingdom": "gb",
  uk: "gb",
};

// Keeps track of orders already sent in this server instance to avoid duplicate CAPI calls
const sentOrderPurchaseEvents = new Set<string>();

/** Hash a string with SHA-256 after trimming and lowercasing, as Meta requires. */
function sha256Normalized(value?: string | null): string | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;
  return createHash("sha256").update(normalized).digest("hex");
}

/** Hash a phone number after keeping digits only (Meta requires E.164 digits without symbols). */
function sha256Phone(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  const digitsOnly = phone.replace(/\D/g, "");
  if (!digitsOnly) return undefined;
  return createHash("sha256").update(digitsOnly).digest("hex");
}

/** Normalize country values to Meta's required lowercase 2-letter ISO 3166-1 code. */
function normalizeCountryCode(country?: string | null): string | undefined {
  if (!country) return undefined;
  const cleaned = country.trim().toLowerCase();
  if (!cleaned) return undefined;
  if (/^[a-z]{2}$/.test(cleaned)) return cleaned;
  return COUNTRY_NAME_TO_ISO[cleaned];
}

/** Extract Meta browser cookies and client network headers from a Next.js request. */
export function extractMetaBrowserSignals(req: NextRequest) {
  const forwardedFor = req.headers.get("x-forwarded-for");
  const clientIpAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    undefined;

  return {
    fbp: req.cookies.get("_fbp")?.value,
    fbc: req.cookies.get("_fbc")?.value,
    clientIpAddress,
    clientUserAgent: req.headers.get("user-agent") || undefined,
  };
}

/** Build the Meta `user_data` payload with hashed PII and unhashed browser/network signals. */
function buildMetaUserData(input?: MetaUserDataInput): Record<string, unknown> {
  if (!input) return {};

  const userData: Record<string, unknown> = {};

  const em = sha256Normalized(input.email);
  const ph = sha256Phone(input.phone);
  const fn = sha256Normalized(input.firstName);
  const ln = sha256Normalized(input.lastName);
  const ct = sha256Normalized(input.city);
  const st = sha256Normalized(input.state);
  const zp = sha256Normalized(input.postalCode?.replace(/\s+/g, ""));
  const country = sha256Normalized(normalizeCountryCode(input.country));
  const externalId = sha256Normalized(input.externalId);

  if (em) userData.em = [em];
  if (ph) userData.ph = [ph];
  if (fn) userData.fn = [fn];
  if (ln) userData.ln = [ln];
  if (ct) userData.ct = [ct];
  if (st) userData.st = [st];
  if (zp) userData.zp = [zp];
  if (country) userData.country = [country];
  if (externalId) userData.external_id = [externalId];

  // Browser cookies and request headers are sent unhashed per Meta spec
  if (input.fbp) userData.fbp = input.fbp;
  if (input.fbc) userData.fbc = input.fbc;
  if (input.clientIpAddress) userData.client_ip_address = input.clientIpAddress;
  if (input.clientUserAgent) userData.client_user_agent = input.clientUserAgent;

  return userData;
}

/** Send a single server-side event to Meta Conversions API. */
export async function sendMetaCapiEvent(input: MetaCapiEventInput) {
  const pixelId = process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const accessToken = process.env.META_CONVERSIONS_API_TOKEN;

  // Skip quietly if credentials are not configured in the current environment
  if (!pixelId || !accessToken) {
    return { skipped: true, reason: "Missing META_PIXEL_ID or META_CONVERSIONS_API_TOKEN" };
  }

  const eventPayload: Record<string, unknown> = {
    event_name: input.eventName,
    event_time: input.eventTime || Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    action_source: "website",
    user_data: buildMetaUserData(input.userData),
  };

  if (input.eventSourceUrl) {
    eventPayload.event_source_url = input.eventSourceUrl;
  }

  if (input.customData) {
    eventPayload.custom_data = {
      currency: DEFAULT_CURRENCY,
      ...input.customData,
    };
  }

  const requestBody: Record<string, unknown> = {
    data: [eventPayload],
  };

  const testEventCode = process.env.META_TEST_EVENT_CODE?.trim();
  if (testEventCode) {
    requestBody.test_event_code = testEventCode;
  }

  const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(5000),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(
      `Meta CAPI HTTP ${res.status}: ${JSON.stringify(data || res.statusText)}`,
    );
  }

  return { success: true, data };
}

/**
 * Look up a paid order in PostgreSQL and send a server-side Purchase event to Meta CAPI.
 * Uses the same `purchase_<orderNumber>` event_id as the browser thank-you page for deduplication.
 */
export async function sendMetaPurchaseEventForOrder(
  orderId: string,
  browserSignals?: Pick<MetaUserDataInput, "fbp" | "fbc" | "clientIpAddress" | "clientUserAgent" > & {
    eventSourceUrl?: string;
  },
) {
  if (!orderId || sentOrderPurchaseEvents.has(orderId)) {
    return { skipped: true, reason: "Already sent in current runtime" };
  }

  const orderRes = await pool.query(
    `SELECT
       o.id,
       o.order_number,
       o.customer_id,
       o.customer_email,
       o.subtotal,
       o.discount_amount,
       o.shipping_amount,
       o.tax_amount,
       o.total_amount,
       o.payment_status,
       o.payment_method,
       o.shipping_provider,
       o.shipping_city,
       o.shipping_state,
       o.shipping_postal_code,
       o.shipping_country,
       c.user_id AS cust_user_id,
       c.email AS cust_email,
       c.phone AS cust_phone,
       c.first_name AS cust_first_name,
       c.last_name AS cust_last_name,
       c.city AS cust_city,
       c.postcode AS cust_postcode
     FROM store_orders o
     LEFT JOIN store_customers c ON c.id = o.customer_id
     WHERE o.id = $1`,
    [orderId],
  );

  if (orderRes.rowCount === 0) {
    return { skipped: true, reason: `Order not found: ${orderId}` };
  }

  const order = orderRes.rows[0];
  if (order.payment_status !== "paid") {
    return { skipped: true, reason: "Order is not paid yet" };
  }

  const shippingLabel = String(order.shipping_provider || "").toLowerCase();
  const deliveryCategory: "in_store" | "curbside" | "home_delivery" =
    shippingLabel.includes("pickup") || shippingLabel.includes("store")
      ? "in_store"
      : shippingLabel.includes("curbside")
        ? "curbside"
        : "home_delivery";

  const itemsRes = await pool.query(
    `SELECT oi.product_id, oi.quantity, oi.price,
            p.name AS product_name,
            c.name AS category_name
     FROM store_order_items oi
     LEFT JOIN store_products p ON p.id = oi.product_id
     LEFT JOIN store_categories c ON c.id = p.category_id
     WHERE oi.order_id = $1`,
    [orderId],
  );

  // Check if customer has any earlier paid orders to classify new vs existing customer
  let customerSegmentation:
    | "new_customer_to_business"
    | "existing_customer_to_business" = "new_customer_to_business";
  const customerLookupEmail = order.customer_email || order.cust_email;

  if (order.customer_id || customerLookupEmail) {
    const priorRes = await pool.query(
      order.customer_id
        ? `SELECT EXISTS (
             SELECT 1 FROM store_orders
             WHERE customer_id = $1 AND id != $2 AND payment_status = 'paid'
           ) AS has_prior`
        : `SELECT EXISTS (
             SELECT 1 FROM store_orders
             WHERE LOWER(customer_email) = LOWER($1) AND id != $2 AND payment_status = 'paid'
           ) AS has_prior`,
      [order.customer_id || customerLookupEmail, orderId],
    );
    if (priorRes.rows[0]?.has_prior) {
      customerSegmentation = "existing_customer_to_business";
    }
  }

  const contents = itemsRes.rows.map((item) => ({
    id: String(item.product_id),
    quantity: Math.max(1, Number(item.quantity) || 1),
    item_price: Number(Number(item.price || 0).toFixed(2)),
    ...(item.product_name ? { title: String(item.product_name) } : {}),
    ...(item.category_name ? { category: String(item.category_name) } : {}),
    delivery_category: deliveryCategory,
  }));

  const uniqueProductNames = Array.from(
    new Set(
      itemsRes.rows
        .map((item) => item.product_name)
        .filter((v): v is string => Boolean(v)),
    ),
  );
  const uniqueCategoryNames = Array.from(
    new Set(
      itemsRes.rows
        .map((item) => item.category_name)
        .filter((v): v is string => Boolean(v)),
    ),
  );

  const contentIds = contents.map((item) => item.id);
  const numItems = contents.reduce((sum, item) => sum + item.quantity, 0);
  const transactionRef = String(order.order_number || order.id);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.asianspices.online").replace(/\/+$/, "");

  const result = await sendMetaCapiEvent({
    eventName: "Purchase",
    // Must match CheckoutStatus / trackPurchase browser eventID so Meta deduplicates
    eventId: `purchase_${transactionRef}`,
    eventSourceUrl: browserSignals?.eventSourceUrl || `${siteUrl}/checkout/success?orderId=${order.id}`,
    userData: {
      email: order.customer_email || order.cust_email,
      phone: order.cust_phone,
      firstName: order.cust_first_name,
      lastName: order.cust_last_name,
      city: order.shipping_city || order.cust_city,
      state: order.shipping_state,
      postalCode: order.shipping_postal_code || order.cust_postcode,
      country: order.shipping_country || "NL",
      externalId: order.cust_user_id
        ? String(order.cust_user_id)
        : order.customer_id
          ? String(order.customer_id)
          : null,
      fbp: browserSignals?.fbp,
      fbc: browserSignals?.fbc,
      clientIpAddress: browserSignals?.clientIpAddress,
      clientUserAgent: browserSignals?.clientUserAgent,
    },
    customData: {
      currency: DEFAULT_CURRENCY,
      value: Number(Number(order.total_amount || 0).toFixed(2)),
      order_id: transactionRef,
      content_type: "product",
      content_ids: contentIds,
      ...(uniqueProductNames.length
        ? { content_name: uniqueProductNames.slice(0, 5).join(", ") }
        : {}),
      ...(uniqueCategoryNames.length
        ? { content_category: uniqueCategoryNames.join(", ") }
        : {}),
      contents,
      num_items: numItems,
      delivery_category: deliveryCategory,
      customer_segmentation: customerSegmentation,
      ...(order.payment_method ? { payment_method: String(order.payment_method) } : {}),
      ...(order.shipping_provider ? { shipping_provider: String(order.shipping_provider) } : {}),
      shipping_amount: Number(Number(order.shipping_amount || 0).toFixed(2)),
      tax_amount: Number(Number(order.tax_amount || 0).toFixed(2)),
      discount_amount: Number(Number(order.discount_amount || 0).toFixed(2)),
    },
  });

  if (result.success) {
    sentOrderPurchaseEvents.add(orderId);
  }

  return result;
}
