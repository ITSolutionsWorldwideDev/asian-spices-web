// apps/web/store/useCurrencyStore.ts

import { create } from "zustand";
import type { Currency } from "@/types/currency";

interface CurrencyStore {
  currencies: Currency[];
  selectedCurrency: string;
  baseCurrency: string;
  rate: number;
  symbol: string;
  hasLoaded: boolean;

  /** Apply list from TanStack and pick selected from localStorage */
  applyCurrencies: (currencies: Currency[]) => void;
  /** Apply exchange rate from TanStack */
  applyRate: (rate: number) => void;
  /** User picks a currency — same localStorage + symbol logic as before */
  setSelectedCurrency: (code: string) => void;
}

export const useCurrencyStore = create<CurrencyStore>((set, get) => ({
  currencies: [],
  selectedCurrency: "EUR",
  baseCurrency: "EUR",
  rate: 1,
  symbol: "€",
  hasLoaded: false,

  applyCurrencies: (currencies) => {
    const { hasLoaded } = get();
    // Only run the initial pick once (matches old hasLoaded guard)
    if (hasLoaded) {
      // Keep the list fresh if TanStack refetches
      set({ currencies });
      return;
    }

    const saved =
      typeof window !== "undefined" ? localStorage.getItem("currency") : null;

    const baseCurrency = currencies.find((c) => c.is_base)?.code || "EUR";
    const selected =
      currencies.find((c) => c.code === saved)?.code || baseCurrency;
    const currencyObj = currencies.find((c) => c.code === selected);

    set({
      currencies,
      selectedCurrency: selected,
      baseCurrency,
      symbol: currencyObj?.symbol || "€",
      // Base currency rate is always 1; non-base waits for the rate query
      rate: selected === baseCurrency ? 1 : get().rate,
      hasLoaded: true,
    });
  },

  applyRate: (rate) => {
    set({ rate: rate || 1 });
  },

  setSelectedCurrency: (code) => {
    const { currencies, baseCurrency } = get();

    const exists = currencies.some((c) => c.code === code);
    if (!exists) {
      console.warn("Invalid currency selected:", code);
      return;
    }

    if (typeof window !== "undefined") {
      localStorage.setItem("currency", code);
    }

    const currencyObj = currencies.find((c) => c.code === code);

    set({
      selectedCurrency: code,
      symbol: currencyObj?.symbol || "",
      // Base → rate 1 immediately; otherwise bootstrap will fill via TanStack
      rate: code === baseCurrency ? 1 : get().rate,
    });
  },
}));
