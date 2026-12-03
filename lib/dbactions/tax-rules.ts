import { pool } from "@/core/db";
import type { TaxRule } from "@/types/location";

/** Same query as /api/tax-rules — for SSR so prices can render without waiting on client JS. */
export async function getTaxRules(
  countryCode: string = "NL",
): Promise<TaxRule[]> {
  const code = countryCode.toUpperCase() || "NL";
  const result = await pool.query<TaxRule>(
    `SELECT id, tax_rate, tax_name, category_id 
     FROM platform_tax_rules 
     WHERE country_code = $1 AND is_active = true`,
    [code],
  );
  return result.rows;
}
