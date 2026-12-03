// apps/web/components/layout/tetimonials/ReviewsSection.tsx

"use client";

import Stars from "./Stars";
import { useProductReviewsInfiniteQuery } from "@/tanstack-queries/reviews";

export default function ReviewsSection({
  productId,
  refreshKey = 0,
}: {
  productId: string;
  refreshKey?: number;
}) {
  const { data, isPending, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useProductReviewsInfiniteQuery(productId, refreshKey);

  if (isPending || !data) return <p>Loading reviews...</p>;

  const firstPage = data.pages[0];
  const reviews = data.pages.flatMap((page) => page.reviews || []);
  const total = firstPage?.total || 0;
  const average = firstPage?.average || 0;
  const breakdown = firstPage?.breakdown || [];

  const breakdownMap: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  breakdown.forEach((b) => {
    breakdownMap[b.rating] = b.count;
  });

  return (
    <section className="max-w-5xl mx-auto px-4 py-10">
      {/* SUMMARY */}
      <div className="flex gap-10 border-b pb-8">
        <div>
          <h2 className="text-5xl font-semibold">{average}</h2>
          <Stars rating={Math.round(Number(average))} />
          <p className="text-sm text-gray-500">{total} reviews</p>
        </div>

        <div className="flex-1 space-y-2">
          {[5, 4, 3, 2, 1].map((star) => (
            <div key={star} className="flex items-center gap-3">
              <span>{star} star</span>
              <div className="flex-1 h-2 bg-gray-200 rounded">
                <div
                  className="h-full bg-orange-500"
                  style={{
                    width: `${(breakdownMap[star] / total) * 100 || 0}%`,
                  }}
                />
              </div>
              <span>{breakdownMap[star]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* REVIEWS */}
      <div className="divide-y">
        {reviews.length === 0 && (
          <p className="py-8 text-center text-gray-500">No reviews yet.</p>
        )}

        {reviews.map((r) => (
          <div key={r.id} className="py-6">
            <p className="font-medium">{r.name}</p>
            <Stars rating={r.rating} />
            <p className="text-sm text-gray-500">
              {r.created_at ? new Date(r.created_at).toDateString() : ""}
            </p>
            <p className="mt-2">{r.comment}</p>
          </div>
        ))}
      </div>

      {/* LOAD MORE */}
      {hasNextPage && (
        <div className="text-center mt-6">
          <button
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="border px-6 py-2 rounded-lg"
          >
            {isFetchingNextPage ? "Loading..." : "Load More"}
          </button>
        </div>
      )}
    </section>
  );
}
