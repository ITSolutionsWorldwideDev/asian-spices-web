export interface Country {
  id: number;
  name: string;
  iso2: string;
  emoji?: string;
  currency_code?: string;
  is_shippable?: boolean;
}

export interface TaxRule {
  id: string;
  tax_rate: string;
  tax_name: string;
  category_id: string | null;
}

export interface TaxRulesResponse {
  rules: TaxRule[];
}

export interface InitLocationResponse {
  country?: string;
}
