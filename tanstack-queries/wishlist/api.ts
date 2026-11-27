import axios from "axios";
import type { WishlistItem } from "@/types/wishlist";

/** Same GET /api/wishlist the wishlist page used before */
export async function fetchWishlist(): Promise<WishlistItem[]> {
  const { data } = await axios.get<WishlistItem[] | { error?: string }>(
    "/api/wishlist",
  );

  if (!Array.isArray(data)) {
    throw new Error(
      (data as { error?: string })?.error || "Failed to load wishlist",
    );
  }

  return data;
}

/** Same POST /api/wishlist as before */
export async function addWishlistItem(productId: string): Promise<void> {
  await axios.post("/api/wishlist", { product_id: productId });
}

/** Same DELETE /api/wishlist for one product */
export async function removeWishlistItem(productId: string): Promise<void> {
  await axios.delete("/api/wishlist", {
    data: { product_id: productId },
  });
}

/** Same DELETE with product_id "all" */
export async function clearWishlistRemote(): Promise<void> {
  await axios.delete("/api/wishlist", {
    data: { product_id: "all" },
  });
}
