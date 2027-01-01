import { fetchShopCategoriesFromDb } from "@/lib/dbactions/categories";
import { getProductsUncached } from "@/lib/dbactions/products/list";
import { fetchHomeReviewsFromDb } from "@/lib/dbactions/products/reviews";
import { getHomeRecipes } from "@/lib/dbactions/recipes/list";
import { mergeFlashSaleDiscountOffers } from "@/lib/commerce/flash-sale-offers";
import { loadHomeBundleDeals } from "@/lib/commerce/home-bundles";
import { getOrSet } from "@/lib/redis/cache";
import { homePageCacheKey, REDIS_TTL } from "@/lib/redis/keys";

/** One Redis key for the whole home SSR payload (per country). */
async function fetchHomePageDataFromDb(countryCode: string) {
  const [saleProducts, categories, exploreProducts, recipes, reviews, bundleDeals] =
    await Promise.all([
      getProductsUncached({
        saleOnly: true,
        sort: "newest",
        page: 1,
        limit: null,
        countryCode,
        showUnavailable: true,
        category: "",
      }),
      fetchShopCategoriesFromDb(),
      getProductsUncached({
        category: "all",
        limit: 10,
        page: 1,
        countryCode,
        sort: "newest",
      }),
      // Same enriched home recipes as /api/recipes?limit=3 (YouTube stats included)
      getHomeRecipes(3),
      fetchHomeReviewsFromDb(1),
      loadHomeBundleDeals(countryCode),
    ]);

  const flashSaleProducts = await mergeFlashSaleDiscountOffers(
    saleProducts,
    countryCode,
  );

  return {
    flashSaleProducts,
    categories,
    exploreProducts,
    recipes,
    reviews,
    bundleDeals,
  };
}

/**
 * Home page data: one get/set for flash sale + categories + explore + recipes + reviews.
 * Other pages/APIs keep their own Redis keys.
 */
export async function getHomePageData(countryCode: string = "NL") {
  return getOrSet(
    homePageCacheKey(countryCode),
    REDIS_TTL.HOME_PAGE,
    () => fetchHomePageDataFromDb(countryCode),
  );
}
