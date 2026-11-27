"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchCurrencies, fetchCurrencyRate } from "./api";
import { currencyKeys } from "./keys";

export function useCurrenciesQuery() {
  return useQuery({
    queryKey: currencyKeys.list(),
    queryFn: fetchCurrencies,
  });
}

export function useCurrencyRateQuery(code: string, enabled = true) {
  return useQuery({
    queryKey: currencyKeys.rate(code),
    queryFn: () => fetchCurrencyRate(code),
    enabled: Boolean(code) && enabled,
  });
}
