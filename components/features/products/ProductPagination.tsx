"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** Amazon-style page list: 1 2 3 … 89 */
function getPages(current: number, total: number): (number | string)[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) return [1, 2, 3, 4, 5, "…", total];
  if (current >= total - 2) {
    return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "…", current - 1, current, current + 1, "…", total];
}

export default function ProductPagination({
  currentPage,
  totalPages,
}: {
  currentPage: number;
  totalPages: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (totalPages <= 1) return null;

  // Keep current filters; only change page
  const href = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (page <= 1) params.delete("page");
    else params.set("page", String(page));
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const linkClass =
    "min-h-[44px] h-11 px-4 flex items-center justify-center rounded-xl border bg-white hover:bg-gray-50 text-sm font-medium";

  return (
    <div className="mt-8 mb-10 flex items-center justify-center gap-2 flex-wrap">
      {currentPage > 1 && (
        <Link href={href(currentPage - 1)} scroll={false} className={linkClass}>
          Previous
        </Link>
      )}

      {getPages(currentPage, totalPages).map((item, i) =>
        item === "…" ? (
          <span key={`e-${i}`} className="px-2 text-gray-400">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={href(item as number)}
            scroll={false}
            className={`min-h-[44px] min-w-[44px] h-11 w-11 flex items-center justify-center rounded-xl border text-sm font-medium ${
              currentPage === item
                ? "bg-orange-600 text-white border-orange-600"
                : "bg-white hover:bg-gray-50 text-gray-700"
            }`}
          >
            {item}
          </Link>
        ),
      )}

      {currentPage < totalPages && (
        <Link href={href(currentPage + 1)} scroll={false} className={linkClass}>
          Next
        </Link>
      )}
    </div>
  );
}
