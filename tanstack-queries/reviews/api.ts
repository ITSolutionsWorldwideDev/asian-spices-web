import type {
  ProductReviewsResponse,
  RecipeReviewsResponse,
  ReviewItem,
  SubmitReviewPayload,
} from "@/types/reviews";

export async function fetchHomeReviews(
  productId: string = "all",
): Promise<ReviewItem[]> {
  const res = await fetch(`/api/products/reviews?productId=${productId}`);

  if (!res.ok) {
    throw new Error("Failed to load reviews");
  }

  const data = await res.json().catch(() => null);
  return Array.isArray(data) ? data : data?.reviews || [];
}

export async function fetchProductReviews(
  productId: string,
  page: number,
): Promise<ProductReviewsResponse> {
  const res = await fetch(
    `/api/products/reviews?productId=${productId}&page=${page}`,
  );
  const json = await res.json().catch(() => null);

  if (!res.ok) {
    return { reviews: [], total: 0, average: 0, breakdown: [] };
  }

  return {
    reviews: json?.reviews || [],
    total: json?.total || 0,
    average: json?.average || 0,
    breakdown: json?.breakdown || [],
  };
}

export async function fetchRecipeReviews(
  recipeId: string,
  page: number,
): Promise<RecipeReviewsResponse> {
  const res = await fetch(
    `/api/products/reviews?recipeId=${recipeId}&page=${page}`,
  );
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || "Failed to load reviews");
  }

  return {
    reviews: data?.reviews || [],
    total: data?.total || 0,
    average: Number(data?.average || 0),
  };
}

export async function submitReview(
  payload: SubmitReviewPayload,
): Promise<{ success: boolean }> {
  const res = await fetch("/api/products/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || "Something went wrong");
  }

  return { success: true };
}
