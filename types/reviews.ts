export type ReviewItem = {
  id: string | number;
  rating: number;
  comment: string;
  name?: string;
  guest_name?: string;
  text?: string;
  stars?: number;
  role?: string;
  title?: string | null;
  created_at?: string;
  status?: string | null;
};

export type ProductReviewsResponse = {
  reviews: ReviewItem[];
  total: number;
  average: number;
  breakdown: Array<{ rating: number; count: number }>;
};

export type RecipeReviewsResponse = {
  reviews: ReviewItem[];
  total: number;
  average: number;
};

export type SubmitReviewPayload = {
  name: string;
  email: string;
  comment: string;
  rating: number;
  product_id?: string | null;
  recipe_id?: string | null;
};
