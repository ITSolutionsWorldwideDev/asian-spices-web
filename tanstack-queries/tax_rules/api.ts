import axios from "axios";
import type { TaxRule, TaxRulesResponse } from "@/types/location";

/** Same endpoint the old Zustand store used */
export async function fetchTaxRules(countryCode: string): Promise<TaxRule[]> {
  const code = countryCode.toUpperCase();
  const { data } = await axios.get<TaxRulesResponse>(
    `/api/tax-rules?country_code=${encodeURIComponent(code)}`,
  );

  return data?.rules || [];
}
