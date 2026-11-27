"use client";

import { useCurrencyBootstrap } from "@/tanstack-queries/currency";

/** Loads currencies + rate through TanStack and syncs into useCurrencyStore */
export default function CurrencyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useCurrencyBootstrap();
  return <>{children}</>;
}
