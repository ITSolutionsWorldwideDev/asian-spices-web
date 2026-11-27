// app/CartSyncProvider.tsx

"use client";

import { useCartSync } from "@/store/useCartSync";
import { useWishlistBootstrap } from "@/tanstack-queries/wishlist";

export default function CartSyncProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useCartSync(); // ✅ safe here
  // Logged-in wishlist from /api/wishlist → Zustand (TanStack)
  useWishlistBootstrap();

  return <>{children}</>;
}