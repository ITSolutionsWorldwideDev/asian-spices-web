/** Simple cache keys for tax-rule queries */
export const taxRuleKeys = {
  all: ["tax-rules"] as const,
  // Rules for one country code
  byCountry: (countryCode: string) =>
    ["tax-rules", "country", countryCode.toUpperCase()] as const,
};
