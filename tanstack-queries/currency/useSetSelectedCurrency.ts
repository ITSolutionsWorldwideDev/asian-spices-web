"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { fetchCurrencyRate } from "./api";
import { currencyKeys } from "./keys";

/**
 * Same as the old store setSelectedCurrency (await rate before continuing),
 * but the rate request goes through TanStack's cache.
 */
export function useSetSelectedCurrency() {
  const queryClient = useQueryClient();

  return async (code: string) => {
    const { currencies, baseCurrency, applyRate, setSelectedCurrency } =
      useCurrencyStore.getState();

    const exists = currencies.some((c) => c.code === code);
    if (!exists) {
      console.warn("Invalid currency selected:", code);
      return;
    }

    setSelectedCurrency(code);

    if (code === baseCurrency) {
      applyRate(1);
      return;
    }

    const data = await queryClient.fetchQuery({
      queryKey: currencyKeys.rate(code),
      queryFn: () => fetchCurrencyRate(code),
    });

    applyRate(data?.rate || 1);
  };
}
