import { cache } from "react";
import { pool } from "@/core/db";
import { getOrSet } from "@/lib/redis/cache";
import { REDIS_KEYS, REDIS_TTL } from "@/lib/redis/keys";
import type { Currency } from "@/types/currency";

/** DB fetch for the currency switcher list (no Redis). */
export async function fetchCurrenciesFromDb(): Promise<Currency[]> {
  const result = await pool.query(
    "SELECT id, name, code, symbol, is_base FROM currencies",
  );
  return result.rows;
}

/**
 * Currencies for SSR + /api/currencies.
 * Redis cache + React cache() so layout and API share one DB hit per request.
 */
export const getCurrencies = cache(async (): Promise<Currency[]> =>
  getOrSet(
    REDIS_KEYS.CURRENCIES,
    REDIS_TTL.CURRENCIES,
    fetchCurrenciesFromDb,
  ),
);
