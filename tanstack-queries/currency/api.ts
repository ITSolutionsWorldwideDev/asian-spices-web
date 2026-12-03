import axios from "axios";
import type { Currency, CurrencyRateResponse } from "@/types/currency";

/** Same endpoint the old Zustand store used */
export async function fetchCurrencies(): Promise<Currency[]> {
  const { data } = await axios.get<Currency[]>("/api/currencies");
  return Array.isArray(data) ? data : [];
}

/** Rate from base currency → target code */
export async function fetchCurrencyRate(
  code: string,
): Promise<CurrencyRateResponse> {
  const { data } = await axios.get<CurrencyRateResponse>(
    `/api/currency-rate?code=${encodeURIComponent(code)}`,
  );

  return {
    rate: data?.rate || 1,
    symbol: data?.symbol,
  };
}
