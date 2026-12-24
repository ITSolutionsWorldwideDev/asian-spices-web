"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Sparkles, Truck, X } from "lucide-react";

const STORAGE_KEY = "christmas-holiday-notice-2026-dismissed";

/** Must sit above fixed site nav (999999) and RegisterOnAppModal (1000000). */
const MODAL_Z_INDEX = 1000002;

const HIDDEN_ROUTES = ["/coming-soon", "/site-access"];

export default function HolidayNoticeModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const isHiddenRoute = HIDDEN_ROUTES.some((route) =>
    pathname?.startsWith(route),
  );

  const closeModal = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, "true");
    } catch {}
    setOpen(false);
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Show once per browser session on customer-facing pages
  useEffect(() => {
    if (!mounted || isHiddenRoute) return;

    try {
      const dismissed = sessionStorage.getItem(STORAGE_KEY) === "true";
      if (!dismissed) {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, [mounted, isHiddenRoute]);

  // Prevent background scroll while popup is visible
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Allow dismissing with Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, closeModal]);

  if (!mounted || !open || isHiddenRoute) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="holiday-notice-title"
      onClick={closeModal}
      style={{ zIndex: MODAL_Z_INDEX }}
      className="fixed inset-0 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-orange-200/80 bg-white shadow-[0_25px_60px_rgba(0,0,0,0.35)] sm:rounded-3xl"
      >
        {/* Festive top accent bar */}
        <div className="relative bg-gradient-to-r from-red-700 via-red-600 to-orange-500 px-6 pt-6 pb-5 text-white">
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close holiday notice"
            className="absolute top-3.5 right-3.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium tracking-wide uppercase">
            <Sparkles className="h-3.5 w-3.5 text-amber-200" />
            <span>Holiday Delivery Notice</span>
          </div>

          <h2
            id="holiday-notice-title"
            className="mt-3 text-xl font-bold tracking-tight sm:text-2xl"
          >
            Season&apos;s Greetings from Asian Spices
          </h2>
        </div>

        {/* Message body */}
        <div className="px-6 py-5 sm:px-7 sm:py-6">
          <div className="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50/70 p-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
              <Truck className="h-5 w-5" />
            </div>
            <p className="text-sm leading-relaxed text-zinc-700 sm:text-[15px]">
              Due to the Christmas holidays, order deliveries may take{" "}
              <span className="font-semibold text-zinc-900">
                3 to 5 working days
              </span>
              .
            </p>
          </div>

          <p className="mt-4 text-center text-sm font-semibold text-red-700 sm:text-[15px]">
            Merry Christmas and Happy New Year from Asian Spices!
          </p>

          <button
            type="button"
            onClick={closeModal}
            className="mt-5 w-full cursor-pointer rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-orange-600 hover:to-orange-700 active:scale-[0.99]"
          >
            Got it, Continue Shopping
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
