"use client";

import { useSession } from "next-auth/react";
import { useWishlistStore } from "@/store/useWishlistStore";
import type { WishlistItem } from "@/types/wishlist";
import {
  useAddWishlistMutation,
  useClearWishlistMutation,
  useRemoveWishlistMutation,
} from "./mutations";

/**
 * Same add / remove / toggle / clear behaviour as before:
 * always update local store; if logged in, also sync via TanStack mutations.
 */
export function useWishlistActions() {
  const { data: session } = useSession();
  const isLoggedIn = !!session?.user;

  const addLocal = useWishlistStore((s) => s.addToWishlist);
  const removeLocal = useWishlistStore((s) => s.removeFromWishlist);
  const clearLocal = useWishlistStore((s) => s.clearWishlist);
  // Subscribe to items so hearts re-render when the list changes
  const items = useWishlistStore((s) => s.items);

  const addMutation = useAddWishlistMutation();
  const removeMutation = useRemoveWishlistMutation();
  const clearMutation = useClearWishlistMutation();

  const isInWishlist = (id: string) =>
    items.some((item) => String(item.id) === String(id));

  const addToWishlist = async (item: WishlistItem) => {
    await addLocal(item);
    if (!isLoggedIn) return;
    try {
      await addMutation.mutateAsync(String(item.id));
    } catch (err) {
      console.error("Add wishlist failed", err);
    }
  };

  const removeFromWishlist = async (id: string) => {
    await removeLocal(id);
    if (!isLoggedIn) return;
    try {
      await removeMutation.mutateAsync(String(id));
    } catch (err) {
      console.error("Remove wishlist failed", err);
    }
  };

  const toggleWishlist = async (item: WishlistItem) => {
    if (isInWishlist(item.id)) {
      await removeFromWishlist(item.id);
    } else {
      await addToWishlist(item);
    }
  };

  const clearWishlist = async () => {
    await clearLocal();
    if (!isLoggedIn) return;
    try {
      await clearMutation.mutateAsync();
    } catch (err) {
      console.error("Failed to bulk clear remote wishlist", err);
    }
  };

  return {
    isLoggedIn,
    isInWishlist,
    addToWishlist,
    removeFromWishlist,
    toggleWishlist,
    clearWishlist,
  };
}
