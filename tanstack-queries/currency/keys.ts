/** Simple cache keys for currency queries */
export const currencyKeys = {
  all: ["currencies"] as const,
  list: () => ["currencies", "list"] as const,
  // Exchange rate for one currency code (relative to base)
  rate: (code: string) => ["currencies", "rate", code] as const,
};
