// app/api/products/route.ts

import { NextRequest, NextResponse } from "next/server";
import {
  getFlashSaleProducts,
  getProductsListing,
} from "@/lib/dbactions/products";

const cleanArray = (arr: string[] = []) =>
  arr.filter((v) => v && v !== "" && v !== "null" && v !== "undefined");

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const subcategories = cleanArray(
    searchParams.get("subcategories")?.split(",") || [],
  );

  const brands = cleanArray(searchParams.get("brands")?.split(",") || []);

  const rawCategory = searchParams.get("category");
  const category =
    rawCategory === "all" || rawCategory === ""
      ? ""
      : rawCategory || "spices";

  const saleOnly = searchParams.get("sale_only") === "true";
  const countryCode = searchParams.get("country") || "NL";
  const page = Number(searchParams.get("page") || "1");
  const limit = Number(searchParams.get("limit") || "20");

  const filters = {
    category,
    subcategories,
    brands,
    minPrice: searchParams.get("min") || searchParams.get("minPrice"),
    maxPrice: searchParams.get("max") || searchParams.get("maxPrice"),
    rate: searchParams.get("rate") || "1",
    search: searchParams.get("search"),
    sort: searchParams.get("sort") || "newest",
    page,
    saleOnly,
    limit,
    countryCode,
    showUnavailable: true,
  };

  try {
    // Home Flash Sale: all sale products, Redis cache-aside (no limit)
    if (saleOnly) {
      const products = await getFlashSaleProducts(countryCode);
      return NextResponse.json({ data: products });
    }

    const { products, pagination } = await getProductsListing(filters);

    return NextResponse.json({
      data: products,
      pagination,
    });
  } catch (error) {
    console.error("API ERROR:", error);

    return NextResponse.json(
      {
        data: [],
        pagination: {
          total: 0,
          page,
          pageSize: limit,
          totalPages: 1,
        },
        error: "Something went wrong",
      },
      { status: 500 },
    );
  }
}
