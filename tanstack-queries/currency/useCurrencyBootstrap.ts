"use client";

import { useEffect } from "react";
import { useCurrencyStore } from "@/store/useCurrencyStore";
import { useCurrenciesQuery, useCurrencyRateQuery } from "./queries";

/**
 * Same logic as the old Zustand fetchCurrencies / fetchRate,
 * but loaded through TanStack Query and synced into the store
 * so existing symbol/rate readers (and getState) keep working.
 */
export function useCurrencyBootstrap() {
  const selectedCurrency = useCurrencyStore((s) => s.selectedCurrency);
  const baseCurrency = useCurrencyStore((s) => s.baseCurrency);
  const hasLoaded = useCurrencyStore((s) => s.hasLoaded);
  const applyCurrencies = useCurrencyStore((s) => s.applyCurrencies);
  const applyRate = useCurrencyStore((s) => s.applyRate);

  const { data: currencies, isSuccess: currenciesReady } = useCurrenciesQuery();

  // Only fetch a rate when the selected currency is not the base
  const needsRate = Boolean(selectedCurrency) && selectedCurrency !== baseCurrency;

  const { data: rateData, isSuccess: rateReady } = useCurrencyRateQuery(
    selectedCurrency,
    // Wait until the list has been applied so baseCurrency is correct
    hasLoaded && needsRate,
  );

  // Apply list + pick selected from localStorage (same as old store)
  useEffect(() => {
    if (!currenciesReady || !currencies?.length) return;
    applyCurrencies(currencies);
  }, [currenciesReady, currencies, applyCurrencies]);

  // Apply rate when TanStack returns it; base currency stays at 1
  useEffect(() => {
    if (!hasLoaded) return;

    if (!needsRate) {
      applyRate(1);
      return;
    }

    if (rateReady && rateData) {
      applyRate(rateData.rate || 1);
    }
  }, [hasLoaded, needsRate, rateReady, rateData, applyRate]);
}
