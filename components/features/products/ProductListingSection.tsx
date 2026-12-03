import FilterSidebar from "@/components/features/products/FilterSidebar";
import InfiniteProducts from "@/components/features/products/InfiniteProducts";
import SortDropdown from "@/components/features/products/filters/SortDropdown";
import { getListingPageSeed } from "@/lib/dbactions/products";

type ListingFilters = {
  category: string;
  subcategories?: string[];
  brands?: string[];
  minPrice?: string;
  maxPrice?: string;
  rate?: string | number;
  search?: string;
  page?: number;
  sort?: string;
};

/** Shared product grid + sidebar — seeds SSR so the list shows with JS off. */
export default async function ProductListingSection({
  filters,
  slugLinks = false,
}: {
  filters: ListingFilters;
  /** Category pages link subcategories as paths instead of query filters. */
  slugLinks?: boolean;
}) {
  const {
    products,
    pagination,
    subcategories,
    brands,
    categories,
    initialTaxRules,
  } = await getListingPageSeed(filters);

  return (
    <div className="relative z-0 grid lg:grid-cols-[260px_1fr] gap-6 container mx-auto p-5">
      {/* No Suspense fallback here — sidebar/sort must be in the HTML when JS is off */}
      <FilterSidebar
        subcategories={subcategories}
        brands={brands}
        categories={categories}
        slugLinks={slugLinks}
      />
      <div className="relative min-w-0 bg-white">
        <SortDropdown />
        <InfiniteProducts
          initialProducts={products}
          initialPagination={pagination}
          filters={filters}
          initialTaxRules={initialTaxRules}
        />
      </div>
    </div>
  );
}
