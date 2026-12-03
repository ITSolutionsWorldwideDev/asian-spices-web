"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { submitReview } from "./api";
import { reviewsKeys } from "./keys";
import type { SubmitReviewPayload } from "@/types/reviews";

export function useSubmitReviewMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitReviewPayload) => submitReview(payload),
    onSuccess: (_data, variables) => {
      // Refresh all cached reviews after a new one is submitted
      void queryClient.invalidateQueries({ queryKey: reviewsKeys.all });
    },
  });
}
