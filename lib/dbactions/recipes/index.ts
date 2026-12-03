export {
  getRecipes,
  getRecipeBySlug,
  getRecipeCategories,
  getLatestRecipeCategories,
  getRecipeTags,
  getRecipeById,
  getHomeRecipes,
  type RecipeTag,
  type RecipeIngredient,
  type RecipeInstruction,
  type RecipeDetail,
} from "./list";

export { getRelatedRecipes, type RelatedRecipe } from "./related";

export {
  getYoutubeVideoStats,
  getYoutubeDurationLabel,
  enrichRecipesWithYoutubeStats,
  getRecipeViewCount,
  getRecipeFavoriteCount,
  isRecipeFavorited,
  addRecipeFavorite,
  removeRecipeFavorite,
  toggleRecipeFavorite,
} from "./stats";

export { getRecipeNutrition, type RecipeNutrient } from "./nutrition";

export { getProductsMatchingIngredientNames } from "./ingredient-products";

export {
  formatRecipeLikeDiscountLabel,
  getRecipeLikeDiscountForUser,
  getEligibleRecipeLikeDiscountsForUser,
  type RecipeLikeDiscount,
} from "./like-discounts";
