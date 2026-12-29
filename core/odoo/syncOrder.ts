import { pool } from "@/core/db";
import { odooExecute } from "./client";
import { syncCustomerToOdoo } from "./syncPartner";

async function getAsianSpicesCompanyId(): Promise<number | null> {
  try {
    const companies = await odooExecute<number[]>(
      "res.company",
      "search",
      [[["name", "ilike", "Asian Spices"]]],
      { limit: 1 }
    );
    if (companies?.length) return companies[0];

    const anyCompanies = await odooExecute<number[]>(
      "res.company",
      "search",
      [[]],
      { limit: 1 }
    );
    return anyCompanies?.[0] || null;
  } catch (err) {
    console.warn("[Odoo Company Resolution Warning]:", err);
    return null;
  }
}

async function getEurCurrencyId(): Promise<number | null> {
  try {
    const currencies = await odooExecute<number[]>(
      "res.currency",
      "search",
      [[["name", "=", "EUR"]]],
      { limit: 1 }
    );
    return currencies?.[0] || null;
  } catch (err) {
    console.warn("[Odoo EUR Currency Warning]:", err);
    return null;
  }
}

async function getEurPricelistId(
  eurCurrencyId: number | null,
  companyId: number | null
): Promise<number | null> {
  if (!eurCurrencyId) return null;
  try {
    const domain: unknown[] = [["currency_id", "=", eurCurrencyId]];
    if (companyId) {
      domain.push(["company_id", "in", [companyId, false]]);
    }
    const pricelists = await odooExecute<number[]>(
      "product.pricelist",
      "search",
      [domain],
      { limit: 1 }
    );
    return pricelists?.[0] || null;
  } catch (err) {
    console.warn("[Odoo EUR Pricelist Warning]:", err);
    return null;
  }
}

/** Convert DB tax_rate (e.g. 0.09, 0.21, or 9, 21) into Odoo percentage (9 or 21). */
function resolveOdooTaxPercent(rawRate: unknown): number {
  const numeric = Number(rawRate || 0);
  if (!numeric || numeric <= 0) return 9;
  const percent = numeric < 1 ? numeric * 100 : numeric;
  return percent >= 15 ? 21 : 9;
}

/** Create an invoice from a confirmed sale.order using Odoo 20's public wizard (private _create_invoices is blocked via RPC). */
async function createInvoiceFromSaleOrder(
  odooOrderId: number,
  odooContext: Record<string, unknown>,
): Promise<number | null> {
  const wizardCtx = {
    ...odooContext,
    active_model: "sale.order",
    active_ids: [odooOrderId],
    active_id: odooOrderId,
  };

  const wizardId = await odooExecute<number>(
    "sale.advance.payment.inv",
    "create",
    [{ advance_payment_method: "delivered" }],
    { context: wizardCtx },
  );

  await odooExecute(
    "sale.advance.payment.inv",
    "create_invoices",
    [[wizardId]],
    { context: wizardCtx },
  );

  const orders = await odooExecute<Array<{ invoice_ids?: number[] }>>(
    "sale.order",
    "read",
    [[odooOrderId]],
    { fields: ["invoice_ids"], context: odooContext },
  );

  const invoiceIds = orders?.[0]?.invoice_ids;
  return invoiceIds?.length ? invoiceIds[invoiceIds.length - 1] : null;
}

async function getOdooSalesTaxId(
  taxRatePercent: number,
  companyId: number | null
): Promise<number | null> {
  if (!taxRatePercent || taxRatePercent <= 0) return null;

  // 1. Company-specific search to prevent multi-company crossover error
  if (companyId) {
    try {
      const companyTaxes = await odooExecute<number[]>(
        "account.tax",
        "search",
        [[
          ["type_tax_use", "=", "sale"],
          ["amount", "=", taxRatePercent],
          ["company_id", "=", companyId],
        ]],
        { limit: 1 }
      );
      if (companyTaxes?.length) return companyTaxes[0];
    } catch (err) {
      console.warn("[Odoo Tax Company Filter Warning]:", err);
    }
  }

  // 2. Fallback search
  try {
    const fallbackTaxes = await odooExecute<number[]>(
      "account.tax",
      "search",
      [[
        ["type_tax_use", "=", "sale"],
        ["amount", "=", taxRatePercent],
      ]],
      { limit: 1 }
    );
    return fallbackTaxes?.[0] || null;
  } catch (err) {
    console.warn("[Odoo Tax Fallback Warning]:", err);
    return null;
  }
}

async function sendOdooInvoiceEmail(
  odooInvoiceId: number,
  odooContext: Record<string, unknown>
) {
  try {
    const templates = await odooExecute<number[]>(
      "mail.template",
      "search",
      [[
        ["model", "=", "account.move"],
        "|",
        ["name", "ilike", "Invoice"],
        ["name", "ilike", "Factuur"],
      ]],
      { limit: 1, context: odooContext }
    );

    const templateId = templates?.[0] || null;
    if (templateId) {
      await odooExecute(
        "mail.template",
        "send_mail",
        [templateId, odooInvoiceId],
        {
          force_send: true,
          email_values: {
            email_from: "order@asianspices.online",
            email_cc: "admin@asianspices.online,ahmad.raza@itsolutionsworldwide.com",
          },
          context: odooContext,
        }
      );
      console.log(`[Odoo Invoice Email]: Invoice #${odooInvoiceId} sent successfully via Odoo`);
    } else {
      console.warn("[Odoo Invoice Email Warning]: No mail.template found for account.move");
    }
  } catch (err) {
    console.warn("[Odoo Invoice Email Error]:", err);
  }
}

export async function syncPaidOrderToOdoo(
  orderId: string,
  options?: { skipCustomerEmail?: boolean },
) {
  const orderRes = await pool.query(
    `SELECT o.*, s.name AS store_name
     FROM store_orders o
     LEFT JOIN stores s ON s.id = COALESCE(o.current_store_id, o.store_id)
     WHERE o.id = $1`,
    [orderId]
  );

  if (orderRes.rowCount === 0) throw new Error(`Order not found: ${orderId}`);
  const order = orderRes.rows[0];

  if (order.payment_status !== "paid") {
    return { skipped: true, reason: "Order is not paid yet" };
  }

  const existingOrders = await odooExecute<number[]>(
    "sale.order",
    "search",
    [[["client_order_ref", "=", order.order_number]]],
    { limit: 1 }
  );
  if (existingOrders?.length) {
    return { skipped: true, reason: "Already synced to Odoo", odooOrderId: existingOrders[0] };
  }

  const companyId = await getAsianSpicesCompanyId();
  const odooContext = companyId
    ? { allowed_company_ids: [companyId], company_id: companyId }
    : {};

  const eurCurrencyId = await getEurCurrencyId();
  const eurPricelistId = await getEurPricelistId(eurCurrencyId, companyId);

  const partnerId = await syncCustomerToOdoo(order.customer_id);

  const itemsRes = await pool.query(
    `SELECT oi.*, p.name AS product_name, p.sku AS product_sku, p.weight AS product_weight
     FROM store_order_items oi
     LEFT JOIN store_products p ON p.id = oi.product_id
     WHERE oi.order_id = $1`,
    [orderId]
  );

  const orderLines: unknown[] = [];
  const lineMetadata: Array<{ weight: string | false; destination: string | false }> = [];

  for (const item of itemsRes.rows) {
    // DB prices are tax-inclusive and tax_rate is stored as decimal (e.g. 0.09, 0.21)
    const taxPercent = resolveOdooTaxPercent(item.tax_rate);
    const dbTaxDecimal = Number(item.tax_rate || 0) > 0 && Number(item.tax_rate) < 1
      ? Number(item.tax_rate)
      : taxPercent / 100;
    const unitPriceExclVat = Number(
      (Number(item.price || 0) / (1 + dbTaxDecimal)).toFixed(4),
    );
    const taxId = await getOdooSalesTaxId(taxPercent, companyId);

    // Look up Odoo product by SKU from bulk imported POS catalog
    let odooProductId: number | null = null;
    if (item.product_sku) {
      try {
        const prods = await odooExecute<number[]>(
          "product.product",
          "search",
          [[
            ["default_code", "=", item.product_sku.trim()],
            ...(companyId ? [["company_id", "in", [companyId, false]]] : []),
          ]],
          { limit: 1, context: odooContext }
        );
        if (prods?.length) odooProductId = prods[0];
      } catch (prodErr) {
        console.warn("[Odoo Product Lookup Warning]:", prodErr);
      }
    }

    const lineName = item.product_name || `Product (${item.product_id})`;
    const lineData: Record<string, unknown> = {
      name: lineName,
      product_uom_qty: Number(item.quantity),
      qty_delivered: Number(item.quantity),
      price_unit: unitPriceExclVat,
      tax_ids: taxId ? [[6, 0, [taxId]]] : [[6, 0, []]],
    };

    if (odooProductId) {
      lineData.product_id = odooProductId;
    }

    orderLines.push([0, 0, lineData]);
    const itemWeight =
      item.product_weight ||
      (order.weight ? `${order.weight}kg` : false);
    lineMetadata.push({
      weight: itemWeight ? String(itemWeight) : false,
      destination: order.shipping_city ? String(order.shipping_city) : false,
    });
  }

  const shippingAmount = Number(order.shipping_amount || 0);
  if (shippingAmount > 0) {
    const standardVatId = await getOdooSalesTaxId(21, companyId);
    const shippingExclVat = Number((shippingAmount / 1.21).toFixed(4));
    orderLines.push([
      0,
      0,
      {
        name: `Shipping (${order.shipping_provider || order.order_type || "Standard"})`,
        product_uom_qty: 1,
        qty_delivered: 1,
        price_unit: shippingExclVat,
        tax_ids: standardVatId ? [[6, 0, [standardVatId]]] : [[6, 0, []]],
      },
    ]);
    lineMetadata.push({ weight: false, destination: false });
  }

  const discountAmount = Number(order.discount_amount || 0);
  if (discountAmount > 0) {
    orderLines.push([
      0,
      0,
      {
        name: "Order Discount",
        product_uom_qty: 1,
        price_unit: -Math.abs(discountAmount),
        tax_ids: [[6, 0, []]],
      },
    ]);
  }

  const orderPayload: Record<string, unknown> = {
    partner_id: partnerId,
    client_order_ref: order.order_number,
    origin: `${order.store_name || "Asian Spices"} | ${order.payment_method?.toUpperCase() || "ONLINE"} (${order.transaction_id || ""})`,
    note: `Store: ${order.store_name || "Default"} | Shipping: ${[
      order.shipping_address_line1,
      order.shipping_postal_code,
      order.shipping_city,
      order.shipping_country,
    ]
      .filter(Boolean)
      .join(", ")}`,
    order_line: orderLines,
  };

  if (companyId) {
    orderPayload.company_id = companyId;
  }
  if (eurCurrencyId) {
    orderPayload.currency_id = eurCurrencyId;
  }
  if (eurPricelistId) {
    orderPayload.pricelist_id = eurPricelistId;
  }

  const odooOrderId = await odooExecute<number>(
    "sale.order",
    "create",
    [orderPayload],
    { context: odooContext }
  );

  await odooExecute(
    "sale.order",
    "action_confirm",
    [[odooOrderId]],
    { context: odooContext }
  );

  let odooInvoiceId: number | null = null;
  try {
    odooInvoiceId = await createInvoiceFromSaleOrder(odooOrderId, odooContext);

    if (odooInvoiceId) {
      // Look up payout bank from store partner if available, otherwise customer partner
      let payoutBankId: number | false = false;
      try {
        if (order.store_name) {
          const storePartners = await odooExecute<Array<{ bank_ids?: number[] }>>(
            "res.partner",
            "search_read",
            [[["name", "ilike", order.store_name]]],
            { fields: ["bank_ids"], limit: 1 },
          );
          if (storePartners?.[0]?.bank_ids?.length) {
            payoutBankId = storePartners[0].bank_ids[0];
          }
        }
        if (!payoutBankId) {
          const partnerBanks = await odooExecute<number[]>(
            "res.partner.bank",
            "search",
            [[["partner_id", "=", partnerId]]],
            { limit: 1 },
          );
          if (partnerBanks?.length) payoutBankId = partnerBanks[0];
        }
      } catch {}

      const moveHeaderUpdate: Record<string, unknown> = {
        x_refund_method: "BANK",
        x_credit_reason: "partner revenue",
      };
      if (eurCurrencyId) moveHeaderUpdate.currency_id = eurCurrencyId;
      if (payoutBankId) moveHeaderUpdate.x_payout_bank_id = payoutBankId;

      await odooExecute(
        "account.move",
        "write",
        [[odooInvoiceId], moveHeaderUpdate],
        { context: odooContext },
      ).catch(() => {});

      // Populate x_order_number, x_weight, x_destination on generated invoice lines
      try {
        const moveLines = await odooExecute<Array<{ id: number }>>(
          "account.move.line",
          "search_read",
          [[["move_id", "=", odooInvoiceId], ["display_type", "=", "product"]]],
          { fields: ["id"], order: "sequence asc, id asc", context: odooContext },
        );
        for (let i = 0; i < (moveLines?.length || 0); i++) {
          const meta = lineMetadata[i];
          await odooExecute(
            "account.move.line",
            "write",
            [
              [moveLines[i].id],
              {
                x_order_number: order.order_number,
                ...(meta?.weight ? { x_weight: meta.weight } : {}),
                ...(meta?.destination ? { x_destination: meta.destination } : {}),
              },
            ],
            { context: odooContext },
          ).catch(() => {});
        }
      } catch (lineMetaErr) {
        console.warn("[Odoo Line Metadata Warning]:", lineMetaErr);
      }

      // Post invoice
      await odooExecute(
        "account.move",
        "action_post",
        [[odooInvoiceId]],
        { context: odooContext }
      );

      // Email invoice with PDF attachment to customer unless suppressed during bulk historical sync
      if (!options?.skipCustomerEmail) {
        await sendOdooInvoiceEmail(odooInvoiceId, odooContext);
      }
    }
  } catch (invErr) {
    console.warn("[Odoo Invoice Creation Warning]:", invErr);
  }

  await pool.query(
    `UPDATE store_orders
     SET odoo_order_id = $1,
         odoo_invoice_id = $2,
         odoo_synced_at = NOW()
     WHERE id = $3`,
    [odooOrderId, odooInvoiceId, orderId]
  );

  return { success: true, odooPartnerId: partnerId, odooOrderId, odooInvoiceId };
}
