/** Simple cache keys for country queries */
export const countryKeys = {
  all: ["countries"] as const,
  // Shippable list used by the header / checkout
  shippable: () => ["countries", "shippable"] as const,
};
