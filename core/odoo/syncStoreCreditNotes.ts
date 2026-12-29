import { pool } from "@/core/db";
import { sendEmail } from "@/core/email";
import { odooExecute } from "./client";
import { syncPaidOrderToOdoo } from "./syncOrder";

const DEFAULT_STORE_COUNTRY = "NL";

type StoreRow = {
  id: string;
  name: string;
  owner_email: string | null;
  store_email: string | null;
  address_line1: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
};

type WindowOrderRow = {
  id: string;
  order_number: string;
  effective_store_id: string;
  shipping_amount: string | number | null;
  shipping_provider: string | null;
  shipping_city: string | null;
};

type OrderItemForCn = {
  product_id: string;
  quantity: number;
  price: string | number;
  tax_rate: string | number | null;
  product_name: string | null;
  product_sku: string | null;
  product_weight: string | null;
};

function formatOdooDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatWeightLabel(rawWeight: string | null, numericKg?: number | null): string {
  if (rawWeight && rawWeight.trim()) {
    return rawWeight.trim().replace(/\s+/g, "");
  }
  if (numericKg && numericKg > 0) {
    return `${numericKg}kg`;
  }
  return "";
}

function resolveTaxPercent(rawRate: unknown): number {
  const numeric = Number(rawRate || 0);
  if (!numeric || numeric <= 0) return 9;
  const percent = numeric < 1 ? numeric * 100 : numeric;
  return percent >= 15 ? 21 : 9;
}

async function resolveCompanyAndCurrency() {
  const companies = await odooExecute<number[]>(
    "res.company",
    "search",
    [[["name", "ilike", "Asian Spices"]]],
    { limit: 1 },
  );
  const companyId = companies?.[0] || 1;
  const odooContext = { allowed_company_ids: [companyId], company_id: companyId };

  const currencies = await odooExecute<number[]>(
    "res.currency",
    "search",
    [[["name", "=", "EUR"]]],
    { limit: 1 },
  );
  const eurCurrencyId = currencies?.[0] || null;

  const taxes = await odooExecute<Array<{ id: number; amount: number }>>(
    "account.tax",
    "search_read",
    [[["type_tax_use", "=", "sale"], ["company_id", "=", companyId], ["amount", "in", [9, 21]]]],
    { fields: ["id", "amount"] },
  );
  const tax9Id = taxes.find((t) => t.amount === 9)?.id || null;
  const tax21Id = taxes.find((t) => t.amount === 21)?.id || null;

  return { companyId, odooContext, eurCurrencyId, tax9Id, tax21Id };
}

/** Ensure a store exists as an Odoo partner (`ref = STORE-<id>`) and return its partner & payout bank IDs. */
export async function ensureOdooStorePartner(
  store: StoreRow,
  bankDetails?: { iban: string; bankName?: string; holderName?: string },
) {
  const partnerRef = `STORE-${store.id}`;
  const email = store.store_email || store.owner_email || false;
  const countryCode = (store.country || DEFAULT_STORE_COUNTRY).toUpperCase();
  const countryIds = await odooExecute<number[]>(
    "res.country",
    "search",
    [[["code", "=", countryCode]]],
    { limit: 1 },
  );

  const payload: Record<string, unknown> = {
    name: store.name,
    ref: partnerRef,
    is_company: true,
    email,
    street: store.address_line1 || false,
    city: store.city || false,
    zip: store.postal_code || false,
    country_id: countryIds?.[0] || false,
    supplier_rank: 1,
  };

  let partnerIds = await odooExecute<number[]>(
    "res.partner",
    "search",
    [[["ref", "=", partnerRef]]],
    { limit: 1 },
  );

  if (!partnerIds?.length) {
    partnerIds = await odooExecute<number[]>(
      "res.partner",
      "search",
      [[["name", "=", store.name], ["is_company", "=", true]]],
      { limit: 1 },
    );
  }

  let partnerId: number;
  if (partnerIds?.length) {
    partnerId = partnerIds[0];
    await odooExecute("res.partner", "write", [[partnerId], payload]);
  } else {
    partnerId = await odooExecute<number>("res.partner", "create", [payload]);
  }

  // Look up existing payout bank or create one if IBAN is provided
  let payoutBankId: number | null = null;
  const existingBanks = await odooExecute<Array<{ id: number }>>(
    "res.partner.bank",
    "search_read",
    [[["partner_id", "=", partnerId]]],
    { fields: ["id"], limit: 1 },
  );

  if (existingBanks?.length) {
    payoutBankId = existingBanks[0].id;
  } else if (bankDetails?.iban) {
    payoutBankId = await odooExecute<number>("res.partner.bank", "create", [
      {
        account_number: bankDetails.iban,
        partner_id: partnerId,
        holder_name: bankDetails.holderName || store.name,
        ...(bankDetails.bankName ? { bank_name: bankDetails.bankName } : {}),
        allow_out_payment: true,
      },
    ]);
  }

  return { partnerId, payoutBankId, email: email || null };
}

/**
 * 2-hour batch job:
 * 1) Syncs all paid orders placed within the lookback window to Odoo (sale.order + invoice)
 * 2) Groups orders by Store and creates 1 Draft EUR Credit Note (`out_refund`) per Store.
 */
export async function runTwoHourStoreCreditNoteSync(options?: {
  windowHours?: number;
  skipOrderSync?: boolean;
}) {
  const windowHours = Math.max(1, options?.windowHours ?? 2);

  // Ensure Credit Note tracking columns exist if run against an unmigrated DB
  await pool.query(`
    ALTER TABLE store_orders
      ADD COLUMN IF NOT EXISTS odoo_credit_note_id INTEGER,
      ADD COLUMN IF NOT EXISTS odoo_credit_note_synced_at TIMESTAMPTZ;
  `);

  // Fetch eligible store-assigned paid orders in the 2-hour window not yet added to a Credit Note.
  // Falls back to order_item_allocations when split routing leaves store_orders.store_id null.
  const ordersRes = await pool.query<WindowOrderRow>(
    `SELECT
       o.id,
       o.order_number,
       COALESCE(o.current_store_id, o.store_id, alloc.store_id) AS effective_store_id,
       o.shipping_amount,
       o.shipping_provider,
       o.shipping_city
     FROM store_orders o
     LEFT JOIN LATERAL (
       SELECT oia.store_id
       FROM order_item_allocations oia
       WHERE oia.order_id = o.id
       ORDER BY oia.allocated_quantity DESC
       LIMIT 1
     ) alloc ON o.current_store_id IS NULL AND o.store_id IS NULL
     WHERE o.payment_status = 'paid'
       AND o.order_status != 'cancelled'
       AND COALESCE(o.current_store_id, o.store_id, alloc.store_id) IS NOT NULL
       AND COALESCE(o.odoo_credit_note_id, 0) = 0
       AND o.created_at >= NOW() - ($1::int * INTERVAL '1 hour')
     ORDER BY o.created_at ASC`,
    [windowHours],
  );

  if (ordersRes.rowCount === 0) {
    return {
      windowHours,
      ordersFound: 0,
      creditNotesCreated: [],
      message: "No new store orders to credit in this 2-hour window.",
    };
  }

  const { companyId, odooContext, eurCurrencyId, tax9Id, tax21Id } =
    await resolveCompanyAndCurrency();

  // 1. Ensure every order in the window is synced to Odoo sale.order + customer invoice
  const orderSyncErrors: Array<{ orderNumber: string; error: string }> = [];
  if (!options?.skipOrderSync) {
    for (const order of ordersRes.rows) {
      await syncPaidOrderToOdoo(order.id, { skipCustomerEmail: true }).catch((err) => {
        orderSyncErrors.push({ orderNumber: order.order_number, error: err.message });
      });
    }
  }

  // Extra Odoo-side deduplication: skip any order_number already present on an out_refund line
  const orderNumbers = ordersRes.rows.map((r) => r.order_number);
  const alreadyCreditedLines = await odooExecute<Array<{ x_order_number: string }>>(
    "account.move.line",
    "search_read",
    [
      [
        ["x_order_number", "in", orderNumbers],
        ["move_id.move_type", "=", "out_refund"],
      ],
    ],
    { fields: ["x_order_number"], context: odooContext },
  );
  const alreadyCreditedSet = new Set(
    alreadyCreditedLines.map((l) => l.x_order_number).filter(Boolean),
  );

  // Group eligible orders by Store
  const groupedByStore = new Map<string, WindowOrderRow[]>();
  for (const order of ordersRes.rows) {
    if (alreadyCreditedSet.has(order.order_number)) continue;
    const list = groupedByStore.get(order.effective_store_id) || [];
    list.push(order);
    groupedByStore.set(order.effective_store_id, list);
  }

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const invoiceDate = formatOdooDate(today);
  const paymentDate = formatOdooDate(tomorrow);

  const createdCreditNotes: Array<{
    storeId: string;
    storeName: string;
    odooPartnerId: number;
    payoutBankId: number | null;
    creditNoteId: number;
    cnNumber: string;
    ordersCount: number;
    orderNumbers: string[];
    amountTotal: number;
    destinationEmail: string | null;
  }> = [];

  for (const [storeId, storeOrders] of groupedByStore.entries()) {
    const storeRes = await pool.query<StoreRow>(
      `SELECT
         s.id,
         s.name,
         s.owner_email,
         ss.store_email,
         sa.address_line1,
         sa.postal_code,
         sa.city,
         sa.country
       FROM stores s
       LEFT JOIN store_settings ss ON ss.store_id = s.id
       LEFT JOIN store_addresses sa ON sa.store_id = s.id
       WHERE s.id = $1
       LIMIT 1`,
      [storeId],
    );

    if (storeRes.rowCount === 0) continue;
    const store = storeRes.rows[0];

    const { partnerId, payoutBankId, email } = await ensureOdooStorePartner(store);

    const invoiceLines: unknown[] = [];

    for (const order of storeOrders) {
      const itemsRes = await pool.query<OrderItemForCn>(
        `SELECT oi.product_id, oi.quantity, oi.price, oi.tax_rate,
                p.name AS product_name, p.sku AS product_sku, p.weight AS product_weight
         FROM store_order_items oi
         LEFT JOIN store_products p ON p.id = oi.product_id
         WHERE oi.order_id = $1`,
        [order.id],
      );

      for (const item of itemsRes.rows) {
        const taxPercent = resolveTaxPercent(item.tax_rate);
        const dbTaxDecimal =
          Number(item.tax_rate || 0) > 0 && Number(item.tax_rate) < 1
            ? Number(item.tax_rate)
            : taxPercent / 100;
        const unitPriceExclVat = Number(
          (Number(item.price || 0) / (1 + dbTaxDecimal)).toFixed(4),
        );
        const taxId = taxPercent === 21 ? tax21Id : tax9Id;

        let odooProductId: number | null = null;
        if (item.product_sku) {
          const prods = await odooExecute<number[]>(
            "product.product",
            "search",
            [[["default_code", "=", item.product_sku.trim()]]],
            { limit: 1, context: odooContext },
          ).catch(() => []);
          if (prods?.length) odooProductId = prods[0];
        }

        invoiceLines.push([
          0,
          0,
          {
            ...(odooProductId ? { product_id: odooProductId } : {}),
            name: item.product_name || `Product (${item.product_id})`,
            quantity: Number(item.quantity),
            price_unit: unitPriceExclVat,
            tax_ids: taxId ? [[6, 0, [taxId]]] : [[6, 0, []]],
            x_order_number: order.order_number,
            x_weight: formatWeightLabel(item.product_weight),
            x_destination: order.shipping_city || "",
          },
        ]);
      }

      // Shipping deduction: negative price on out_refund deducts shipping from partner revenue
      const shippingAmount = Number(order.shipping_amount || 0);
      if (shippingAmount > 0) {
        const shippingExclVat = Number((shippingAmount / 1.21).toFixed(4));
        invoiceLines.push([
          0,
          0,
          {
            name: `Shipping (${order.shipping_provider || "Standard"})`,
            quantity: 1,
            price_unit: -Math.abs(shippingExclVat),
            tax_ids: tax21Id ? [[6, 0, [tax21Id]]] : [[6, 0, []]],
            x_order_number: order.order_number,
            x_weight: "",
            x_destination: order.shipping_city || "",
          },
        ]);
      }
    }

    if (invoiceLines.length === 0) continue;

    const cnNumber = await odooExecute<string>("ir.sequence", "next_by_code", [
      "asian.spices.credit.note",
    ]);

    const creditNotePayload: Record<string, unknown> = {
      move_type: "out_refund",
      partner_id: partnerId,
      company_id: companyId,
      invoice_date: invoiceDate,
      ref: "orders",
      x_cn_number: cnNumber || false,
      x_refund_method: "BANK",
      x_payment_date: paymentDate,
      x_credit_reason: "partner revenue",
      ...(eurCurrencyId ? { currency_id: eurCurrencyId } : {}),
      ...(payoutBankId ? { x_payout_bank_id: payoutBankId } : {}),
      invoice_line_ids: invoiceLines,
    };

    const creditNoteId = await odooExecute<number>(
      "account.move",
      "create",
      [creditNotePayload],
      { context: odooContext },
    );

    // Read computed total in Draft status (never call action_post here — kept in Draft for review)
    const createdMove = await odooExecute<Array<{ amount_total: number }>>(
      "account.move",
      "read",
      [[creditNoteId]],
      { fields: ["amount_total"], context: odooContext },
    );

    const orderIds = storeOrders.map((o) => o.id);
    await pool.query(
      `UPDATE store_orders
       SET odoo_credit_note_id = $1,
           odoo_credit_note_synced_at = NOW()
       WHERE id = ANY($2::uuid[])`,
      [creditNoteId, orderIds],
    );

    createdCreditNotes.push({
      storeId: store.id,
      storeName: store.name,
      odooPartnerId: partnerId,
      payoutBankId,
      creditNoteId,
      cnNumber: cnNumber || `CN-${creditNoteId}`,
      ordersCount: storeOrders.length,
      orderNumbers: storeOrders.map((o) => o.order_number),
      amountTotal: createdMove?.[0]?.amount_total ?? 0,
      destinationEmail: email,
    });
  }

  return {
    windowHours,
    ordersFound: ordersRes.rowCount,
    orderSyncErrors,
    creditNotesCreated: createdCreditNotes,
  };
}

/**
 * Review & Approval Step:
 * Posts an approved Draft Credit Note in Odoo and emails the official PDF to the store's email.
 */
export async function approveAndSendCreditNote(params: {
  creditNoteId: number;
  overrideEmail?: string;
}) {
  const { creditNoteId, overrideEmail } = params;
  const { odooContext } = await resolveCompanyAndCurrency();

  const moves = await odooExecute<
    Array<{
      id: number;
      name: string | false;
      move_type: string;
      state: string;
      partner_id: [number, string] | false;
      amount_total: number;
      invoice_date: string | false;
      x_cn_number: string | false;
      x_payment_date: string | false;
    }>
  >(
    "account.move",
    "read",
    [[creditNoteId]],
    {
      fields: [
        "id",
        "name",
        "move_type",
        "state",
        "partner_id",
        "amount_total",
        "invoice_date",
        "x_cn_number",
        "x_payment_date",
      ],
      context: odooContext,
    },
  );

  if (!moves?.length) {
    throw new Error(`Credit Note #${creditNoteId} not found in Odoo`);
  }

  const move = moves[0];
  if (move.move_type !== "out_refund") {
    throw new Error(`Move #${creditNoteId} is not a Credit Note (out_refund)`);
  }

  // Post the Credit Note if still in Draft status
  if (move.state === "draft") {
    await odooExecute("account.move", "action_post", [[creditNoteId]], {
      context: odooContext,
    });
  }

  const partnerId = Array.isArray(move.partner_id) ? move.partner_id[0] : null;
  const partnerName = Array.isArray(move.partner_id) ? move.partner_id[1] : "Partner";
  let partnerEmail: string | null = null;

  if (partnerId) {
    const partners = await odooExecute<Array<{ email: string | false }>>(
      "res.partner",
      "read",
      [[partnerId]],
      { fields: ["email"] },
    );
    if (partners?.[0]?.email) {
      partnerEmail = String(partners[0].email);
    }
  }

  const recipientEmail = (overrideEmail || partnerEmail || "").trim();
  if (!recipientEmail) {
    throw new Error(
      `No destination email configured for ${partnerName} (and no overrideEmail provided)`,
    );
  }

  const cnLabel = String(move.x_cn_number || move.name || `CN-${creditNoteId}`);

  // Download official Odoo PDF when ODOO_PASSWORD / ODOO_WEB_PASSWORD is configured
  let pdfBuffer: Buffer | null = null;
  const webPassword = process.env.ODOO_WEB_PASSWORD || process.env.ODOO_PASSWORD;
  const odooUrl = process.env.ODOO_URL;
  const odooDb = process.env.ODOO_DB;
  const odooUser = process.env.ODOO_USERNAME;

  if (webPassword && odooUrl && odooDb && odooUser) {
    try {
      const authRes = await fetch(`${odooUrl}/web/session/authenticate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          params: { db: odooDb, login: odooUser, password: webPassword },
        }),
      });
      const cookie = authRes.headers.get("set-cookie")?.split(";")[0];
      if (cookie) {
        const pdfRes = await fetch(
          `${odooUrl}/report/pdf/asian_spices_credit_note.report_credit_note_document/${creditNoteId}`,
          { headers: { Cookie: cookie } },
        );
        if (pdfRes.ok) {
          pdfBuffer = Buffer.from(await pdfRes.arrayBuffer());
        }
      }
    } catch (pdfErr) {
      console.warn("[Credit Note PDF Fetch Warning]:", pdfErr);
    }
  }

  const emailResult = await sendEmail({
    to: recipientEmail,
    fromAccount: "billing",
    subject: `Asian Spices Partner Credit Note ${cnLabel}`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #222; line-height: 1.6;">
        <h2 style="margin-bottom: 8px;">Asian Spices Partner Credit Note</h2>
        <p>Dear ${partnerName},</p>
        <p>Your Credit Note <strong>${cnLabel}</strong> has been reviewed and approved.</p>
        <ul>
          <li><strong>Credit Note Number:</strong> ${cnLabel}</li>
          <li><strong>Credit Note Date:</strong> ${move.invoice_date || "-"}</li>
          <li><strong>Scheduled Payment Date:</strong> ${move.x_payment_date || "-"}</li>
          <li><strong>Total Amount:</strong> EUR ${Number(move.amount_total || 0).toFixed(2)}</li>
        </ul>
        <p>${pdfBuffer ? "Please find your official Credit Note PDF attached." : "Please log in to your portal or contact finance@asianspices.online if you need a PDF copy."}</p>
        <p>Best regards,<br/>Asian Spices Finance</p>
      </div>
    `,
    ...(pdfBuffer
      ? {
          attachments: [
            {
              filename: `${cnLabel}.pdf`,
              content: pdfBuffer,
              contentType: "application/pdf",
            },
          ],
        }
      : {}),
  });

  return {
    success: true,
    creditNoteId,
    cnNumber: cnLabel,
    state: "posted",
    sentTo: recipientEmail,
    pdfAttached: Boolean(pdfBuffer),
    emailResult,
  };
}
