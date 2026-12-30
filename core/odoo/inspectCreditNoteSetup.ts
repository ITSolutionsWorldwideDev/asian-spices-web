import { pool } from "@/core/db";
import { odooExecute } from "./client";

/**
 * Read-only diagnostic check for Odoo Dev custom fields, Credit Note cron/module,
 * VAT taxes, and Asian Spices Dev DB columns/orders ready for Credit Note sync.
 */
export async function inspectOdooCreditNoteSetup() {
  // 1. Check Dev DB order counts and schema columns for weight/bank/shipping
  const [orderStatsRes, columnCheckRes] = await Promise.all([
    pool.query(`
      SELECT
        payment_status,
        order_status,
        COUNT(*)::int AS total,agr store bj
        COUNT(*) FILTER (WHERE odoo_order_id IS NOT NULL)::int AS already_in_odoo
      FROM store_orders
      GROUP BY payment_status, order_status
      ORDER BY total DESC
    `),
    pool.query(`
      SELECT table_name, column_name, data_type
      FROM information_schema.columns
      WHERE table_name IN ('store_orders', 'store_order_items', 'store_products', 'stores')
        AND (
          column_name ILIKE '%weight%'
          OR column_name ILIKE '%bank%'
          OR column_name ILIKE '%iban%'
          OR column_name ILIKE '%account%'
          OR column_name ILIKE '%city%'
          OR column_name ILIKE '%ship%'
          OR column_name ILIKE '%store%'
        )
      ORDER BY table_name, column_name
    `),
  ]);

  // 2. Inspect Odoo custom fields, cron jobs, installed module, taxes, and existing credit notes
  const [
    customFields,
    crons,
    modules,
    saleTaxes,
    creditNotes,
    saleOrdersCount,
  ] = await Promise.all([
    odooExecute<any[]>("ir.model.fields", "search_read", [
      [
        [
          "model",
          "in",
          [
            "sale.order",
            "sale.order.line",
            "account.move",
            "account.move.line",
            "res.partner",
          ],
        ],
        "|",
        ["name", "=like", "x_%"],
        "|",
        ["name", "ilike", "weight"],
        "|",
        ["name", "ilike", "destination"],
        "|",
        ["name", "ilike", "payout"],
        "|",
        ["name", "ilike", "refund"],
        ["name", "ilike", "credit"],
      ],
    ], {
      fields: ["model", "name", "field_description", "ttype", "relation"],
      limit: 200,
    }),
    odooExecute<any[]>("ir.cron", "search_read", [
      [
        "|",
        ["name", "ilike", "credit"],
        ["code", "ilike", "credit_note"],
      ],
    ], {
      fields: ["id", "name", "active", "interval_number", "interval_type", "nextcall", "code"],
      limit: 20,
    }).catch((err) => ({ error: err.message })),
    odooExecute<any[]>("ir.module.module", "search_read", [
      [
        "|",
        ["name", "ilike", "asian_spices"],
        ["name", "ilike", "credit_note"],
      ],
    ], {
      fields: ["name", "state", "latest_version"],
      limit: 20,
    }).catch((err) => ({ error: err.message })),
    odooExecute<any[]>("account.tax", "search_read", [
      [["type_tax_use", "=", "sale"]],
    ], {
      fields: ["id", "name", "amount", "company_id", "active"],
      limit: 50,
    }),
    odooExecute<any[]>("account.move", "search_read", [
      [["move_type", "in", ["out_refund", "in_refund"]]],
    ], {
      fields: ["id", "name", "move_type", "state", "amount_total", "currency_id", "invoice_date"],
      limit: 10,
      order: "id desc",
    }).catch((err) => ({ error: err.message })),
    odooExecute<number>("sale.order", "search_count", [[]]).catch(() => null),
  ]);

  return {
    devDb: {
      orderStats: orderStatsRes.rows,
      relevantColumns: columnCheckRes.rows,
    },
    odooDev: {
      saleOrdersCount,
      customFields,
      crons,
      modules,
      saleTaxes,
      recentCreditNotes: creditNotes,
    },
  };
}
