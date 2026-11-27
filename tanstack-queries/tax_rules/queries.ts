"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchTaxRules } from "./api";
import { taxRuleKeys } from "./keys";

export function useTaxRulesQuery(countryCode: string, enabled = true) {
  return useQuery({
    queryKey: taxRuleKeys.byCountry(countryCode),
    queryFn: () => fetchTaxRules(countryCode),
    enabled: Boolean(countryCode) && enabled,
  });
}
