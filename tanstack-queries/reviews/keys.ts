/** Simple cache keys for review queries */
export const reviewsKeys = {
  /** Invalidate everything under reviews */
  all: ["reviews"],

  /** Home / slider reviews */
  home: (productId = "all") => ["reviews", "home", productId],

  /** Product detail reviews */
  product: (productId: string, refreshKey = 0) => [
    "reviews",
    "product",
    productId,
    refreshKey,
  ],

  /** Recipe reviews */
  recipe: (recipeId: string) => ["reviews", "recipe", recipeId],
};
