"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchWishlist } from "./api";
import { wishlistKeys } from "./keys";

/** Server wishlist — only when the user is logged in */
export function useWishlistQuery(enabled: boolean) {
  return useQuery({
    queryKey: wishlistKeys.list(),
    queryFn: fetchWishlist,
    enabled,
  });
}
