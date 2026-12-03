// apps/web/components/layout/productdescpage/DescMain.tsx

"use client";

import ProductDesc from "@/components/features/products/ProductDesc";
import RelatedProductsSlider from "./RelatedProductsSlider";
import { useProductDetailQuery } from "@/tanstack-queries/products";
import type { TaxRule } from "@/types/location";

interface Props {
  product: any;
  relatedProducts: any[];
  category: string;
  /** Country used for React Query cache key (defaults to NL) */
  country?: string;
  /** SSR tax rules so prices render with JS off */
  initialTaxRules?: TaxRule[];
}

/**
 * SSR seeds the first visit; React Query keeps product + related in cache
 * so same-session revisits skip the client /api/products/[slug] fetch.
 */
export default function ProductDescrption({
  product,
  relatedProducts,
  category,
  country = "NL",
  initialTaxRules,
}: Props) {
  const { data } = useProductDetailQuery(product?.slug || "", country, {
    product,
    relatedProducts,
  });

  const displayProduct = data?.product || product;
  const displayRelated = data?.relatedProducts || relatedProducts;
  const displayCategory = displayProduct?.category_name || category;

  return (
    <div className="bg-gray-50">
      <ProductDesc
        product={displayProduct}
        category={displayCategory}
        initialTaxRules={initialTaxRules}
      />

      <div className="container mx-auto mt-6 sm:mt-10 px-4 py-4 sm:p-5">
        <h2 className="text-black font-bold text-lg sm:text-xl mb-4 sm:mb-5">
          You May Also Like
        </h2>
        <RelatedProductsSlider products={displayRelated} />
      </div>
    </div>
  );
}
