/** One recipe row from GET /api/recipes */
export type RecipeListItem = {
  id: number;
  title: string;
  slug: string;
  short_description?: string | null;
  thumbnail_url?: string | null;
  youtube_url?: string | null;
  preparation_time?: number | null;
  cooking_time?: number | null;
  servings?: number | null;
  difficulty?: string | null;
  is_featured?: boolean;
  created_at?: string;
  total_views?: number | null;
  /** Filled on home recipes by server-side YouTube enrichment */
  youtube_duration?: string | null;
  youtube_views?: number | null;
  category_id?: number | null;
  category_name?: string | null;
  category_slug?: string | null;
  tags?: Array<{
    id: number;
    name: string;
    slug: string;
    color?: string | null;
  }>;
};

/** Payload returned by GET /api/recipes */
export type RecipesListResponse = {
  success: boolean;
  items: RecipeListItem[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  error?: string;
};

/** GET/POST /api/recipes/favorites response body */
export type RecipeFavoriteState = {
  count: number;
  saved: boolean;
};
