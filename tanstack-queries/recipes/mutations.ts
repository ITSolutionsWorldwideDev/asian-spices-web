"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toggleRecipeFavorite } from "./api";
import { recipeKeys } from "./keys";
import type { RecipeFavoriteState } from "@/types/recipes";

/** Like/toggle a recipe — same POST /api/recipes/favorites as before */
export function useToggleRecipeFavoriteMutation(recipeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => toggleRecipeFavorite(recipeId),
    onSuccess: (data: RecipeFavoriteState) => {
      // Keep the heart / like count in sync without waiting for a refetch
      queryClient.setQueryData(recipeKeys.favorite(recipeId), data);
    },
  });
}
