import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/core/db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Atomically claim one-time GA4/Pixel purchase tracking for a paid order.
 * Prevents duplicate `transaction_id` hits when a thank-you URL is reopened on another device.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";

    if (!UUID_RE.test(orderId)) {
      return NextResponse.json(
        { shouldTrack: false, error: "Invalid orderId" },
        { status: 400 },
      );
    }

    const result = await pool.query(
      `UPDATE store_orders
       SET ga_tracked = true
       WHERE id = $1
         AND payment_status = 'paid'
         AND COALESCE(ga_tracked, false) = false
       RETURNING id`,
      [orderId],
    );

    return NextResponse.json({ shouldTrack: (result.rowCount ?? 0) === 1 });
  } catch (err: any) {
    // Fail open if an environment DB hasn't added `ga_tracked` yet so checkout never breaks
    if (err?.code === "42703") {
      return NextResponse.json({ shouldTrack: true, fallback: true });
    }
    console.error("[Claim GA Tracking Error]:", err);
    return NextResponse.json({ shouldTrack: true, fallback: true });
  }
}
