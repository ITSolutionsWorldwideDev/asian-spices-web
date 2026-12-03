"use client";

import { useEffect, useRef } from "react";
import { useGlobalStore } from "@/store/useGlobalStore";
import { fetchInitLocation } from "@/tanstack-queries/countries";
import { useShippableCountriesQuery } from "@/tanstack-queries/countries";
import { useTaxRulesQuery } from "@/tanstack-queries/tax_rules";

const DEFAULT_COUNTRY = "NL";

/**
 * Same logic as the old Zustand fetchInitialData / tax fetch,
 * but loaded through TanStack Query and synced into useGlobalStore
 * so existing country/tax readers (and getState) keep working.
 */
export function useLocationBootstrap() {
  const hasInitialized = useGlobalStore((s) => s.hasInitialized);
  const selectedCountry = useGlobalStore((s) => s.selectedCountry);
  const applyCountries = useGlobalStore((s) => s.applyCountries);
  const applyInitialCountry = useGlobalStore((s) => s.applyInitialCountry);
  const applyTaxRules = useGlobalStore((s) => s.applyTaxRules);
  const markTaxRulesFailed = useGlobalStore((s) => s.markTaxRulesFailed);

  // Avoid running the async location resolve more than once
  const resolvingRef = useRef(false);

  const {
    data: countries,
    isSuccess: countriesReady,
    isError: countriesError,
  } = useShippableCountriesQuery();

  const {
    data: taxRules,
    isSuccess: taxReady,
    isError: taxError,
    isFetching: taxFetching,
  } = useTaxRulesQuery(selectedCountry, hasInitialized);

  // If the countries request fails, still unlock defaults (same as old catch)
  useEffect(() => {
    if (!countriesError || hasInitialized) return;
    console.error("Countries initialization pipeline broken: query failed");
    applyInitialCountry([], DEFAULT_COUNTRY);
    markTaxRulesFailed();
  }, [
    countriesError,
    hasInitialized,
    applyInitialCountry,
    markTaxRulesFailed,
  ]);

  // Apply country list + pick selected (localStorage → init-location → NL)
  useEffect(() => {
    if (!countriesReady || !countries) return;

    // Keep list fresh on refetch after first init
    if (hasInitialized) {
      applyCountries(countries);
      return;
    }

    if (resolvingRef.current) return;
    resolvingRef.current = true;

    (async () => {
      try {
        let targetCountry = "";
        if (typeof window !== "undefined") {
          targetCountry = localStorage.getItem("selected_country") || "";
        }

        if (!targetCountry) {
          try {
            const locData = await fetchInitLocation();
            if (locData.country) {
              targetCountry = locData.country;
            }
          } catch (locErr) {
            console.warn(
              "Failed resolving location state completely, using absolute default.",
              locErr,
            );
          }
        }

        if (!targetCountry) targetCountry = DEFAULT_COUNTRY;

        const countryExists = countries.some(
          (c) => c.iso2.toUpperCase() === targetCountry.toUpperCase(),
        );

        const finalSelection = countryExists
          ? targetCountry.toUpperCase()
          : DEFAULT_COUNTRY;

        applyInitialCountry(countries, finalSelection);
      } catch (error) {
        console.error("Countries initialization pipeline broken:", error);
        // Still mark init so tax query can run with the default country
        applyInitialCountry(countries, DEFAULT_COUNTRY);
      }
    })();
  }, [
    countriesReady,
    countries,
    hasInitialized,
    applyCountries,
    applyInitialCountry,
  ]);

  // Sync tax rules when TanStack returns them (or fails)
  useEffect(() => {
    if (!hasInitialized) return;

    // While a new country is loading, leave taxRulesLoaded false
    // (confirmCountryChange already set it false)
    if (taxFetching) return;

    if (taxReady && taxRules) {
      applyTaxRules(taxRules);
      return;
    }

    if (taxError) {
      markTaxRulesFailed();
    }
  }, [
    hasInitialized,
    taxReady,
    taxError,
    taxFetching,
    taxRules,
    applyTaxRules,
    markTaxRulesFailed,
  ]);
}
