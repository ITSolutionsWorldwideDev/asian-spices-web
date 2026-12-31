import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { webAuthOptions } from "@/core/auth";
import { pool } from "@/core/db";
import {
  extractMetaBrowserSignals,
  sendMetaCapiEvent,
} from "@/core/meta/conversionsApi";
import type { MetaClientTrackRequest, MetaStandardEventName } from "@/types/meta";

const ALLOWED_EVENTS = new Set<MetaStandardEventName>([
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
  "Purchase",
]);

/** Load email, phone, and external ID from the paid order for Purchase matching. */
async function lookupPurchaseMatchingData(orderRef?: string | null) {
  if (!orderRef) return null;

  const res = await pool.query(
    `SELECT
       o.customer_email,
       o.customer_id,
       c.email AS cust_email,
       c.phone AS cust_phone,
       c.user_id AS cust_user_id
     FROM store_orders o
     LEFT JOIN store_customers c ON c.id = o.customer_id
     WHERE o.order_number = $1 OR o.id::text = $1
     LIMIT 1`,
    [orderRef],
  );

  if (!res.rowCount) return null;

  const order = res.rows[0];
  return {
    email: order.customer_email || order.cust_email || null,
    phone: order.cust_phone || null,
    externalId: order.cust_user_id
      ? String(order.cust_user_id)
      : order.customer_id
        ? String(order.customer_id)
        : null,
  };
}

/** Relay browser ecommerce events to Meta Conversions API with matching eventId for deduplication. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<MetaClientTrackRequest>;

    if (!body?.eventName || !ALLOWED_EVENTS.has(body.eventName) || !body?.eventId) {
      return NextResponse.json(
        { success: false, error: "Invalid Meta tracking payload" },
        { status: 400 },
      );
    }

    // Enrich with logged-in user email and ID when available so EMQ stays high on ViewContent / AddToCart
    const session = await getServerSession(webAuthOptions).catch(() => null);
    // Purchase can also match guest checkouts by looking up the order
    const purchaseMatch =
      body.eventName === "Purchase"
        ? await lookupPurchaseMatchingData(body.customData?.order_id).catch(() => null)
        : null;

    const result = await sendMetaCapiEvent({
      eventName: body.eventName,
      eventId: body.eventId,
      eventSourceUrl: body.eventSourceUrl,
      userData: {
        ...extractMetaBrowserSignals(req),
        email: purchaseMatch?.email || session?.user?.email || null,
        phone: purchaseMatch?.phone || null,
        externalId:
          purchaseMatch?.externalId ||
          (session?.user?.id ? String(session.user.id) : null),
      },
      customData: body.customData,
    });

    return NextResponse.json({ success: true, result });
  } catch (err) {
    // Analytics errors should never break the storefront UX
    console.error("[Meta CAPI Track Route Error]:", err);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
