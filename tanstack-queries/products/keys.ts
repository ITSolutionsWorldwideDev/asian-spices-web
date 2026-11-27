/** Simple cache keys for product queries */
export const productKeys = {
  all: ["products"] as const,
  // Home flash sale slider
  flashSale: () => ["products", "flash-sale"] as const,
  // Home Explore The Collection (category + country)
  explore: (category: string, country: string) =>
    ["products", "explore", category || "all", country.toUpperCase()] as const,
  // Category / listing pages — filters + country (infinite pages)
  list: (filtersKey: string, country: string) =>
    ["products", "list", filtersKey, country.toUpperCase()] as const,
};
