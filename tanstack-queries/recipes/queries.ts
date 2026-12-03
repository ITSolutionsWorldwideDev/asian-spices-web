"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchRecipeFavorite,
  fetchRecipes,
  type FetchRecipesParams,
} from "./api";
import { recipeKeys } from "./keys";
import type { RecipeFavoriteState, RecipeListItem } from "@/types/recipes";

/** Home discover reels — same /api/recipes?limit=3 as before */
export function useHomeRecipesQuery(initialData?: RecipeListItem[]) {
  return useQuery({
    queryKey: recipeKeys.home(),
    queryFn: () => fetchRecipes({ limit: 3 }),
    initialData: initialData?.length ? initialData : undefined,
  });
}

/** Recipes list / search — same /api/recipes query params as before */
export function useRecipesQuery(
  params: FetchRecipesParams,
  options?: { enabled?: boolean },
) {
  const clean: FetchRecipesParams = {
    page: params.page,
    limit: params.limit,
    search: params.search?.trim() || undefined,
    category: params.category || undefined,
    tag: params.tag || undefined,
    featured: params.featured,
  };
  const paramsKey = JSON.stringify(clean);

  return useQuery({
    queryKey: recipeKeys.list(paramsKey),
    queryFn: () => fetchRecipes(clean),
    enabled: options?.enabled ?? true,
  });
}

/**
 * Favorite count + saved flag for one recipe.
 * SSR can seed this so the heart shows correctly before any client refetch.
 */
export function useRecipeFavoriteQuery(
  recipeId: string,
  options?: {
    initialData?: RecipeFavoriteState;
    enabled?: boolean;
  },
) {
  return useQuery({
    queryKey: recipeKeys.favorite(recipeId),
    queryFn: () => fetchRecipeFavorite(recipeId),
    enabled: options?.enabled ?? Boolean(recipeId),
    initialData: options?.initialData,
    // Treat SSR seed as fresh so we do not double-hit the API on first paint
    initialDataUpdatedAt: options?.initialData ? Date.now() : undefined,
  });
}
