/** Simple cache keys for product queries */
export const productKeys = {
  all: ["products"] as const,
  // Home flash sale slider
  flashSale: () => ["products", "flash-sale"] as const,
  // Home Explore The Collection (category + country)
  explore: (category: string, country: string) =>
    ["products", "explore", category || "all", country.toUpperCase()] as const,
  // Category / listing pages — filters + country + page
  list: (filtersKey: string, country: string, page: number) =>
    ["products", "list", filtersKey, country.toUpperCase(), page] as const,
  // Product detail — slug + country
  detail: (slug: string, country: string) =>
    ["products", "detail", slug, country.toUpperCase()] as const,
};
