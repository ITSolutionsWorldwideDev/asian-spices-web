type PageWithReviews = {
  reviews?: unknown[];
  total?: number;
};

/** Shared infinite-query page resolver for product/recipe review lists. */
export function getReviewsNextPageParam(
  lastPage: PageWithReviews,
  allPages: PageWithReviews[],
) {
  const loaded = allPages.reduce(
    (sum, page) => sum + (page.reviews?.length || 0),
    0,
  );

  if (loaded < (lastPage.total || 0)) {
    return allPages.length + 1;
  }

  return undefined;
}
