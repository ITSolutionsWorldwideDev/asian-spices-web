// apps/web/store/useGlobalStore.ts

import { create } from "zustand";
import type { Country, TaxRule } from "@/types/location";

interface GlobalState {
  countries: Country[];
  selectedCountry: string;
  taxRules: TaxRule[];
  /** True after /api/tax-rules has been fetched (prevents premature 21% flash). */
  taxRulesLoaded: boolean;
  /** True after first country list + selection resolve (TanStack bootstrap). */
  hasInitialized: boolean;

  pendingCountryChange: string | null;
  setPendingCountryChange: (code: string | null) => void;
  confirmCountryChange: () => void;

  /** Apply list from TanStack (after first init). */
  applyCountries: (countries: Country[]) => void;
  /** First-load: set list + selected country + cookie. */
  applyInitialCountry: (countries: Country[], code: string) => void;
  /** Apply tax rules from TanStack. */
  applyTaxRules: (rules: TaxRule[]) => void;
  /** Mark tax fetch finished even when it failed (same as old store). */
  markTaxRulesFailed: () => void;

  setSelectedCountry: (code: string) => void;
}

const DEFAULT_COUNTRY = "NL";

/** Read cookie value on the client (empty on the server). */
const readCookie = (name: string): string => {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
};

/**
 * Start with the last known country so checkout/header don't flash NL.
 * Order: localStorage → cookie → NL default.
 */
const getInitialCountry = (): string => {
  if (typeof window === "undefined") return DEFAULT_COUNTRY;

  const fromStorage = localStorage.getItem("selected_country") || "";
  const fromCookie = readCookie("selected_country");
  const picked = (fromStorage || fromCookie || DEFAULT_COUNTRY).toUpperCase();

  return picked.length === 2 ? picked : DEFAULT_COUNTRY;
};

/** Mirror the choice into a cookie so server-rendered pages can price without a ?country= param. */
const persistCountryCookie = (code: string) => {
  if (typeof document === "undefined") return;
  document.cookie = `selected_country=${code}; path=/; max-age=31536000; samesite=lax`;
};

export const useGlobalStore = create<GlobalState>((set, get) => ({
  countries: [],
  selectedCountry: getInitialCountry(),
  taxRules: [],
  taxRulesLoaded: false,
  hasInitialized: false,
  pendingCountryChange: null,

  setPendingCountryChange: (code) => set({ pendingCountryChange: code }),

  applyCountries: (countries) => {
    set({ countries });
  },

  applyInitialCountry: (countries, code) => {
    const cleanCode = code.toUpperCase() || DEFAULT_COUNTRY;
    persistCountryCookie(cleanCode);
    set({
      countries,
      selectedCountry: cleanCode,
      hasInitialized: true,
    });
  },

  applyTaxRules: (rules) => {
    set({ taxRules: rules || [], taxRulesLoaded: true });
  },

  markTaxRulesFailed: () => {
    set({ taxRulesLoaded: true });
  },

  // Opens the confirm modal (same as before — does not change country yet)
  setSelectedCountry: (code) => {
    const cleanCode = code.toUpperCase();
    const currentCountry = get().selectedCountry;

    if (currentCountry === cleanCode) return;

    set({ pendingCountryChange: cleanCode });
  },

  // User confirmed in the modal — selection only; tax comes from TanStack
  confirmCountryChange: () => {
    const cleanCode = get().pendingCountryChange;
    if (!cleanCode) return;

    if (typeof window !== "undefined") {
      localStorage.setItem("selected_country", cleanCode);
    }
    persistCountryCookie(cleanCode);

    set({
      selectedCountry: cleanCode,
      pendingCountryChange: null,
      taxRulesLoaded: false,
    });
  },
}));
