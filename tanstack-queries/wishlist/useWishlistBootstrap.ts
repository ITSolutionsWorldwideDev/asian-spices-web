"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useWishlistStore } from "@/store/useWishlistStore";
import { useWishlistQuery } from "./queries";

/**
 * When logged in, load /api/wishlist via TanStack and sync into the Zustand store
 * so hearts / wishlist page keep using the same local items.
 */
export function useWishlistBootstrap() {
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";
  const setWishlist = useWishlistStore((s) => s.setWishlist);

  const { data, isSuccess, isError } = useWishlistQuery(isLoggedIn);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (isError) {
      console.error("Failed to sync remote wishlist state");
      return;
    }
    if (isSuccess && Array.isArray(data)) {
      setWishlist(data);
    }
  }, [isLoggedIn, isSuccess, isError, data, setWishlist]);
}
