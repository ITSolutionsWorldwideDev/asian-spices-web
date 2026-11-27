/** Simple cache keys for wishlist queries */
export const wishlistKeys = {
  all: ["wishlist"] as const,
  // Logged-in user's server wishlist
  list: () => ["wishlist", "list"] as const,
};
