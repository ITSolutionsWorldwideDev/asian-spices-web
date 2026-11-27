import axios from "axios";
import type {
  RecipeFavoriteState,
  RecipeListItem,
  RecipesListResponse,
} from "@/types/recipes";

export type FetchRecipesParams = {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  tag?: string;
  featured?: boolean;
};

/** Same /api/recipes params the home + nav search used before */
export async function fetchRecipes(
  params: FetchRecipesParams = {},
): Promise<RecipeListItem[]> {
  const search = new URLSearchParams();

  if (params.page != null) search.set("page", String(params.page));
  if (params.limit != null) search.set("limit", String(params.limit));
  if (params.search) search.set("search", params.search);
  if (params.category) search.set("category", params.category);
  if (params.tag) search.set("tag", params.tag);
  if (params.featured) search.set("featured", "true");

  const qs = search.toString();
  const { data } = await axios.get<RecipesListResponse>(
    qs ? `/api/recipes?${qs}` : "/api/recipes",
  );

  if (data?.success === false) {
    throw new Error(data.error || "Failed to fetch recipes");
  }

  return data?.items || [];
}

/** Thrown when POST /api/recipes/favorites returns 401 */
export class RecipeFavoriteAuthError extends Error {
  status = 401 as const;

  constructor(message = "Unauthorized") {
    super(message);
    this.name = "RecipeFavoriteAuthError";
  }
}

/** Same GET /api/recipes/favorites?recipeId=… */
export async function fetchRecipeFavorite(
  recipeId: string,
): Promise<RecipeFavoriteState> {
  const { data } = await axios.get<{
    success?: boolean;
    count?: number;
    saved?: boolean;
    error?: string;
  }>("/api/recipes/favorites", { params: { recipeId } });

  if (data?.error && data.success === false) {
    throw new Error(data.error);
  }

  return {
    count: Number(data?.count || 0),
    saved: Boolean(data?.saved),
  };
}

/** Same POST /api/recipes/favorites { recipeId } */
export async function toggleRecipeFavorite(
  recipeId: string,
): Promise<RecipeFavoriteState> {
  try {
    const { data } = await axios.post<{
      success?: boolean;
      saved?: boolean;
      count?: number;
      error?: string;
    }>("/api/recipes/favorites", { recipeId });

    if (!data?.success && data?.error) {
      throw new Error(data.error || "Failed to save favorite");
    }

    return {
      count: Number(data?.count || 0),
      saved: Boolean(data?.saved),
    };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      throw new RecipeFavoriteAuthError(
        error.response.data?.error || "Unauthorized",
      );
    }
    throw error;
  }
}
