import { NextRequest, NextResponse } from "next/server";
import {
  getProductBySlug,
  getProductReviewsSummary,
  getRelatedProducts,
} from "@/lib/dbactions/products";

/** Product detail payload for React Query revisits (same shape as SSR seed). */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const country =
      req.nextUrl.searchParams.get("country")?.toUpperCase() || "NL";

    if (!slug) {
      return NextResponse.json(
        { success: false, error: "Missing product slug" },
        { status: 400 },
      );
    }

    const product = await getProductBySlug(slug, country);
    if (!product?.id) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 },
      );
    }

    const [relatedProducts, reviewStats] = await Promise.all([
      getRelatedProducts(product.category_id, country),
      getProductReviewsSummary(product.id),
    ]);

    const enrichedProduct = {
      ...product,
      rating: Number(product.rating || reviewStats?.average || 0),
      avg_rating: Number(product.avg_rating || reviewStats?.average || 0),
      reviews: Number(product.reviews || reviewStats?.total || 0),
    };

    return NextResponse.json({
      success: true,
      product: enrichedProduct,
      relatedProducts: relatedProducts || [],
    });
  } catch (error: any) {
    console.error("GET PRODUCT BY SLUG ERROR:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to fetch product",
      },
      { status: 500 },
    );
  }
}
