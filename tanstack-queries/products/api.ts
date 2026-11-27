import axios from "axios";

/** Same endpoint the home flash sale section used before */
export async function fetchFlashSaleProducts(): Promise<any[]> {
  const { data } = await axios.get<{ data?: any[] }>(
    "/api/products?sale_only=true&sort=random",
  );

  return data?.data || [];
}

/** Home Explore The Collection products — same /api/products params as before */
export async function fetchExploreProducts(params: {
  category: string;
  country: string;
}): Promise<any[]> {
  const search = new URLSearchParams({
    category: params.category || "all",
    limit: "10",
    page: "1",
    country: params.country || "NL",
    sort: "newest",
  });

  const { data } = await axios.get<{ data?: any[] }>(
    `/api/products?${search.toString()}`,
  );

  return data?.data || [];
}

/** Category / listing pages — same /api/products params InfiniteProducts used before */
export async function fetchProductsList(params: {
  filters: Record<string, unknown>;
  country: string;
  page: number;
  limit?: number;
}): Promise<any[]> {
  const search = new URLSearchParams();

  Object.entries(params.filters || {}).forEach(([key, value]) => {
    if (value == null || value === "") return;

    if (Array.isArray(value)) {
      if (value.length > 0) {
        search.set(key, value.join(","));
      }
      return;
    }

    search.set(key, String(value));
  });

  search.set("country", (params.country || "NL").toUpperCase());
  search.set("page", String(params.page || 1));
  search.set("limit", String(params.limit ?? 20));

  const { data } = await axios.get<{ data?: any[] }>(
    `/api/products?${search.toString()}`,
  );

  return data?.data || [];
}
