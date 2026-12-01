"use client";

import { useQuery } from "@tanstack/react-query";
import type { Currency } from "@/types/currency";
import { fetchCurrencies, fetchCurrencyRate } from "./api";
import { currencyKeys } from "./keys";

/** Optional SSR seed from root layout so first paint skips /api/currencies */
export function useCurrenciesQuery(initialData?: Currency[]) {
  return useQuery({
    queryKey: currencyKeys.list(),
    queryFn: fetchCurrencies,
    initialData: initialData?.length ? initialData : undefined,
  });
}

export function useCurrencyRateQuery(code: string, enabled = true) {
  return useQuery({
    queryKey: currencyKeys.rate(code),
    queryFn: () => fetchCurrencyRate(code),
    enabled: Boolean(code) && enabled,
  });
}
