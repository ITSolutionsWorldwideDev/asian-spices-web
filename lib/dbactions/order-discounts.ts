type Queryable = {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: any[] }>;
};

/** Save the offers that were applied when the order was created. */
export async function saveOrderDiscounts(
  db: Queryable,
  orderId: string,
  discounts: { id: string; name: string; rule_type?: string; amount: number }[],
) {
  if (!orderId || !discounts.length) return;

  const savedFreeRules = new Set<string>();

  for (const discount of discounts) {
    const amount = Number(discount.amount) || 0;
    // Buy X Get Y Free is saved with amount 0 so the store still sees the offer.
    if (amount <= 0 && discount.rule_type !== "buy_x_get_y") continue;
    if (amount <= 0) {
      const ruleKey = String(discount.id || discount.name || "");
      if (savedFreeRules.has(ruleKey)) continue;
      savedFreeRules.add(ruleKey);
    }

    await db.query(
      `INSERT INTO store_order_discounts
        (order_id, rule_id, rule_name, rule_type, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        orderId,
        discount.id || null,
        discount.name || "Offer",
        discount.rule_type || "offer",
        amount,
      ],
    );
  }
}
