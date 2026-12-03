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

export type ProductsListResult = {
  products: any[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
};

/** Category / listing pages — one page at a time with pagination meta */
export async function fetchProductsList(params: {
  filters: Record<string, unknown>;
  country: string;
  page: number;
  limit?: number;
}): Promise<ProductsListResult> {
  const search = new URLSearchParams();
  const page = params.page || 1;
  const limit = params.limit ?? 20;

  Object.entries(params.filters || {}).forEach(([key, value]) => {
    if (value == null || value === "") return;
    // Page/limit come from the dedicated args below
    if (key === "page" || key === "limit") return;

    if (Array.isArray(value)) {
      if (value.length > 0) {
        search.set(key, value.join(","));
      }
      return;
    }

    search.set(key, String(value));
  });

  search.set("country", (params.country || "NL").toUpperCase());
  search.set("page", String(page));
  search.set("limit", String(limit));

  const { data } = await axios.get<{
    data?: any[];
    pagination?: ProductsListResult["pagination"];
  }>(`/api/products?${search.toString()}`);

  const products = data?.data || [];
  const pagination = data?.pagination || {
    total: products.length,
    page,
    pageSize: limit,
    totalPages: Math.max(1, Math.ceil(products.length / Math.max(limit, 1))),
  };

  return { products, pagination };
}

export type ProductDetailResult = {
  product: any;
  relatedProducts: any[];
};

/** Product detail page — same payload SSR builds for DescMain */
export async function fetchProductDetail(params: {
  slug: string;
  country: string;
}): Promise<ProductDetailResult> {
  const search = new URLSearchParams({
    country: (params.country || "NL").toUpperCase(),
  });

  const { data } = await axios.get<{
    success?: boolean;
    product?: any;
    relatedProducts?: any[];
  }>(`/api/products/${encodeURIComponent(params.slug)}?${search.toString()}`);

  return {
    product: data?.product || null,
    relatedProducts: Array.isArray(data?.relatedProducts)
      ? data.relatedProducts
      : [],
  };
}
