import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { redis } from "@/lib/redis/client";
import {
  getFirst20ProductOfEachCategoryCacheKey,
  getMostlyViewdProductsCacheKey,
  homeExploreAllCacheKey,
  homePageCacheKey,
  saleProductsCacheKey,
  categoryBrandsCacheKey,
  categorySubcategoriesCacheKey,
  REDIS_KEYS,
} from "@/lib/redis/keys";

/**
 * On-demand ISR for the storefront.
 * Admin calls this after a product create/update/delete.
 *
 * POST /api/revalidate
 * Header: x-revalidate-secret: <REVALIDATE_SECRET>
 * Body: { paths?: string[], categorySlug?: string, productSlug?: string }
 */
export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-revalidate-secret");
  const expected = process.env.REVALIDATE_SECRET;

  if (!expected || secret !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      paths?: string[];
      categorySlug?: string;
      productSlug?: string;
    };

    // Home = Flash Sale SSR; /products = catalog list
    const paths = new Set<string>(["/", "/products"]);

    if (body.categorySlug) {
      paths.add(`/${body.categorySlug}`);
      if (body.productSlug) {
        paths.add(`/${body.categorySlug}/${body.productSlug}`);
      }
    }

    for (const path of body.paths || []) {
      if (typeof path === "string" && path.startsWith("/")) {
        paths.add(path);
      }
    }

    for (const path of paths) {
      revalidatePath(path);
    }

    // Drop Redis listing + product caches so regenerated pages are not stale
    const category = body.categorySlug || "all";
    const redisKeys = new Set<string>([
      homePageCacheKey("NL"),
      getFirst20ProductOfEachCategoryCacheKey(category, "NL"),
      getFirst20ProductOfEachCategoryCacheKey("all", "NL"),
      homeExploreAllCacheKey("NL"),
      saleProductsCacheKey("NL"),
      categoryBrandsCacheKey(category),
      categorySubcategoriesCacheKey(category),
    ]);

    // Product detail Redis (mostly-viewed slugs) — clear for NL and any other country key
    if (body.productSlug) {
      redisKeys.add(getMostlyViewdProductsCacheKey(body.productSlug, "NL"));
    }

    if (redis) {
      try {
        if (body.productSlug) {
          const detailPattern = `${REDIS_KEYS.GET_MOSTLY_VIEWD_PRODUCTS}:${body.productSlug}:*`;
          const detailKeys = await redis.keys(detailPattern);
          for (const key of detailKeys) {
            redisKeys.add(key);
          }
        }

        const keysToDelete = Array.from(redisKeys);
        if (keysToDelete.length > 0) {
          await redis.del(...keysToDelete);
        }
      } catch (error) {
        console.error("Redis cache bust failed (ISR still ran):", error);
      }
    }

    return NextResponse.json({
      revalidated: true,
      paths: Array.from(paths),
    });
  } catch (error) {
    console.error("Revalidate error:", error);
    return NextResponse.json({ error: "Revalidate failed" }, { status: 500 });
  }
}
