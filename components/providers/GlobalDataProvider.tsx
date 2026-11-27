// app/GlobalDataProvider.tsx

"use client";

import { useLocationBootstrap } from "@/tanstack-queries/location";

/** Loads countries + tax rules through TanStack and syncs into useGlobalStore */
export default function GlobalDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useLocationBootstrap();
  return <>{children}</>;
}
