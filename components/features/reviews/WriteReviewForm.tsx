// apps/web/components/layout/reviews/WriteReviewForm.tsx

"use client";

import { useLoaderStore } from "@/store/useLoaderStore";
import { useSubmitReviewMutation } from "@/tanstack-queries/reviews";
import { CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface WriteReviewFormProps {
  productId?: string;
  recipeId?: string;
  onSuccess?: () => void;
}

export default function WriteReviewForm({
  productId,
  recipeId,
  onSuccess,
}: WriteReviewFormProps) {
  const [hover, setHover] = useState(0);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const { show, hide } = useLoaderStore();
  const submitReview = useSubmitReviewMutation();
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    comment: "",
    rating: 0,
  });

  // Clear the delayed success callback if the form unmounts early
  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setMessage("");
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.rating) {
      setMessage("Please select a rating");
      return;
    }

    setMessage("");

    try {
      show("Adding Reviews...");

      await submitReview.mutateAsync({
        ...formData,
        product_id: productId || null,
        recipe_id: recipeId || null,
      });

      setFormData({
        name: "",
        email: "",
        comment: "",
        rating: 0,
      });

      // Keep the success screen visible briefly before parent closes/switches
      setSubmitted(true);
      successTimerRef.current = setTimeout(() => {
        onSuccess?.();
      }, 2500);
    } catch (err: unknown) {
      console.error(err);
      setMessage("Failed to submit review. Please try again.");
    } finally {
      hide();
    }
  };

  const loading = submitReview.isPending;

  if (submitted) {
    return (
      <div
        className="notranslate mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-xl"
        translate="no"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-green-600">
          <CheckCircle2 className="h-8 w-8" strokeWidth={2} aria-hidden />
        </div>
        <h2 className="text-xl font-bold text-gray-900">
          Review submitted successfully
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          Thank you for sharing your feedback. It may appear after approval.
        </p>
      </div>
    );
  }

  return (
    <div
      className="notranslate mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-xl"
      translate="no"
    >
      <h2 className="mb-4 text-center text-2xl font-bold">Leave a Review</h2>

      {message && (
        <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-600">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="text"
          name="name"
          placeholder="Your Name"
          value={formData.name}
          onChange={handleChange}
          required
          className="w-full rounded-lg border p-3 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />

        <input
          type="email"
          name="email"
          placeholder="Your Email"
          value={formData.email}
          onChange={handleChange}
          required
          className="w-full rounded-lg border p-3 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />

        <div>
          <p className="mb-2 font-medium">Your Rating:</p>

          <div className="flex cursor-pointer select-none gap-2 text-3xl">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = (hover || formData.rating) >= star;

              return (
                <span
                  key={star}
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      rating: star,
                    }))
                  }
                  onMouseEnter={() => setHover(star)}
                  onMouseLeave={() => setHover(0)}
                  className={`transition ${
                    active ? "scale-110 text-yellow-400" : "text-gray-300"
                  }`}
                >
                  ★
                </span>
              );
            })}
          </div>
        </div>

        <textarea
          name="comment"
          placeholder="Write your review..."
          value={formData.comment}
          onChange={handleChange}
          required
          rows={4}
          className="w-full rounded-lg border p-3 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-red-500 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Submit Review"}
        </button>
      </form>
    </div>
  );
}
