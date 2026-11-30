"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  fetchHomeReviews,
  fetchProductReviews,
  fetchRecipeReviews,
} from "./api";
import { reviewsKeys } from "./keys";
import { getReviewsNextPageParam } from "./utils";
import type { ReviewItem } from "@/types/reviews";

export function useHomeReviewsQuery(
  productId: string = "all",
  initialData?: ReviewItem[],
) {
  return useQuery({
    queryKey: reviewsKeys.home(productId),
    queryFn: () => fetchHomeReviews(productId),
    // Seed from SSR so cards paint with JS off
    initialData: initialData?.length ? initialData : undefined,
  });
}

export function useProductReviewsInfiniteQuery(
  productId: string,
  refreshKey = 0,
) {
  return useInfiniteQuery({
    queryKey: reviewsKeys.product(productId, refreshKey),
    queryFn: ({ pageParam }) => fetchProductReviews(productId, pageParam),
    initialPageParam: 1,
    getNextPageParam: getReviewsNextPageParam,
    enabled: Boolean(productId),
  });
}

export function useRecipeReviewsInfiniteQuery(recipeId: string) {
  return useInfiniteQuery({
    queryKey: reviewsKeys.recipe(recipeId),
    queryFn: ({ pageParam }) => fetchRecipeReviews(recipeId, pageParam),
    initialPageParam: 1,
    getNextPageParam: getReviewsNextPageParam,
    enabled: Boolean(recipeId),
  });
}
