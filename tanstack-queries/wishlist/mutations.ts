"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addWishlistItem,
  clearWishlistRemote,
  removeWishlistItem,
} from "./api";
import { wishlistKeys } from "./keys";

export function useAddWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId: string) => addWishlistItem(productId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wishlistKeys.all });
    },
  });
}

export function useRemoveWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId: string) => removeWishlistItem(productId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wishlistKeys.all });
    },
  });
}

export function useClearWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => clearWishlistRemote(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wishlistKeys.all });
    },
  });
}
