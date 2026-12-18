// app/api/paynl/confirm/route.ts

import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/core/db";
import {
  assignNextStore,
  logOrderEvent,
  ORDER_EVENTS,
} from "@/core/order-routing";

import { sendOrderConfirmationEmail } from "@/core/email-templates";
import { syncPaidOrderToOdoo } from "@/core/odoo/syncOrder";
import {
  extractMetaBrowserSignals,
  sendMetaPurchaseEventForOrder,
} from "@/core/meta/conversionsApi";

export async function POST(req: NextRequest) {
  try {
    const { orderId, statusAction, transactionId } = await req.json();

    if (!orderId || !statusAction) {
      return NextResponse.json(
        { success: false, error: "Missing data" },
        { status: 400 },
      );
    }

    const action = statusAction.toLowerCase();

    console.log("action === ", action);

    let paymentStatus: "pending" | "paid" | "failed" = "pending";

    if (action === "paid") paymentStatus = "paid";
    else if (["failed", "cancelled", "expired"].includes(action)) {
      paymentStatus = "failed";
    }

    console.log("paymentStatus === ", paymentStatus);

    if (paymentStatus === "paid") {
      const client = await pool.connect();
      let shouldSendEmail = false;

      try {
        await client.query("BEGIN");

        const updateResult: any = await client.query(
          `UPDATE store_orders
               SET payment_status = 'paid',
                   order_status = 'pending', 
                   transaction_id = $1,
                   updated_at = NOW()
               WHERE id = $2 AND payment_status != 'paid'
               RETURNING id`,
          [transactionId, orderId],
        );

        if (updateResult?.rowCount > 0) {
          shouldSendEmail = true;

          // Log payment collection completion event
          await logOrderEvent(client, {
            orderId: orderId,
            eventType: ORDER_EVENTS.ASSIGNED,
            message: `Paynl capture successful. Captured Reference ID: ${transactionId}. Order created and routing started`,
            metadata: { transactionId },
          });

          // ⚡ RUN CRITICAL STORE SELECTION PIPELINE ⚡
          console.log(
            `Executing decentralized routing for Order ID: ${orderId}`,
          );
          await assignNextStore(client, orderId);
        } else {
          // Check if confirmation email was already sent
          const emailEventCheck = await client.query(
            `SELECT id FROM order_events WHERE order_id = $1 AND event_type = 'confirmation_email_sent' LIMIT 1`,
            [orderId],
          );
          if (emailEventCheck.rowCount === 0) {
            shouldSendEmail = true;
          }
        }

        await client.query("COMMIT");

        if (shouldSendEmail) {
          try {
            await sendOrderConfirmationEmail(orderId);
          } catch (emailErr) {
            console.error("[Email Trigger Error PayNL Workflow]:", emailErr);
          }

          await syncPaidOrderToOdoo(orderId).catch((err) =>
            console.error("[Odoo Sync Error]:", err)
          );

          await sendMetaPurchaseEventForOrder(
            orderId,
            extractMetaBrowserSignals(req),
          ).catch((err) =>
            console.error("[Meta CAPI Purchase Error PayNL Confirm]:", err),
          );
        }

        return NextResponse.json({
          success: true,
          transactionId: transactionId,
        });
      } catch (txError) {
        await client.query("ROLLBACK");
        throw txError; // Bubbles up to outer catch block handler
      } finally {
        client.release();
      }
    }

    let query = `
      UPDATE store_orders
      SET payment_status = $1,
          transaction_id = COALESCE($2, transaction_id),
          updated_at = NOW()
      WHERE id = $3
        AND payment_status != 'paid'
      RETURNING payment_status
      `;

    const result: any = await pool.query(query, [
      paymentStatus,
      transactionId,
      orderId,
    ]);

    // console.log("result === ", result);

    return NextResponse.json({
      success: true,
      updated: result?.rowCount > 0,
    });
  } catch (err) {
    console.error("Confirm error:", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
