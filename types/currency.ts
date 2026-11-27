export interface Currency {
  id: number;
  name: string;
  code: string;
  symbol: string;
  is_base: boolean;
}

export interface CurrencyRateResponse {
  rate: number;
  symbol?: string;
}
