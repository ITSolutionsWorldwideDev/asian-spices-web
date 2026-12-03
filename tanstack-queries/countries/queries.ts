"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchShippableCountries } from "./api";
import { countryKeys } from "./keys";

export function useShippableCountriesQuery() {
  return useQuery({
    queryKey: countryKeys.shippable(),
    queryFn: fetchShippableCountries,
  });
}
