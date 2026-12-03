import axios from "axios";
import type { Country, InitLocationResponse } from "@/types/location";

/** Same endpoint the old Zustand store used */
export async function fetchShippableCountries(): Promise<Country[]> {
  const { data } = await axios.get<Country[]>("/api/countries?shippable=true");
  return Array.isArray(data) ? data : [];
}

/** Geo/default country when nothing is saved in localStorage */
export async function fetchInitLocation(): Promise<InitLocationResponse> {
  const { data } = await axios.get<InitLocationResponse>("/api/init-location");
  return data || {};
}
