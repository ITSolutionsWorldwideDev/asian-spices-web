/** Simple cache keys for category queries */
export const categoryKeys = {
  all: ["categories"],
  list: () => ["categories", "list"],
  // One category sidebar payload (subcategories + brands) from /api/category/[slug]
  sidebar: (slug: string) => ["categories", "sidebar", slug],
  // Kept for older call sites — same cache entry as sidebar
  subcategories: (slug: string) => ["categories", "sidebar", slug],
};
