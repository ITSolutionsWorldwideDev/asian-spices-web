/** Simple cache keys for recipe queries */
export const recipeKeys = {
  all: ["recipes"] as const,
  // Home discover carousel: /api/recipes?limit=3
  home: () => ["recipes", "home"] as const,
  // List / search with optional filters
  list: (paramsKey: string) => ["recipes", "list", paramsKey] as const,
  // Like count + whether the current user saved this recipe
  favorite: (recipeId: string) => ["recipes", "favorite", recipeId] as const,
};
