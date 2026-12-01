"use client";

import { useCurrencyBootstrap } from "@/tanstack-queries/currency";
import type { Currency } from "@/types/currency";

/** Loads currencies + rate through TanStack and syncs into useCurrencyStore */
export default function CurrencyProvider({
  children,
  initialCurrencies,
}: {
  children: React.ReactNode;
  initialCurrencies?: Currency[];
}) {
  useCurrencyBootstrap(initialCurrencies);
  return <>{children}</>;
}
