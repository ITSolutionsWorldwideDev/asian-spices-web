import React from "react";
import Link from "next/link";
import { getProductPath } from "@/lib/catalog/product-path";
import { stripHtml } from "@/lib/seo/product-metadata";
import { useCurrencyStore } from "@/store/useCurrencyStore";

interface FlashSaleProduct {
  id: string | number;
  title: string;
  weight?: string | number | null;
  image: string;
  base_price: number;
  oldPrice: number;
  off: string;
  /** Optional leftover from older mock data — not shown in the hover card */
  left?: number;
  save: string;
  description: string;
  qualities: string[];
  rating: number;
  reviews?: number;
  /** Optional leftover from older mock data — not shown in the hover card */
  rating_percentage?: string;
  slug?: string;
  category_slug?: string;
  subcategory_slug?: string;
}

interface HoverCardProps {
  item: FlashSaleProduct;
  setHoveredId: React.Dispatch<React.SetStateAction<number | null>>;
}

// Replace with your image path

// Star icon component
const StarIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg
    className={`w-5 h-5 ${filled ? "text-yellow-400" : "text-gray-300"}`}
    fill="currentColor"
    viewBox="0 0 20 20"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.817 2.045a1 1 0 00-.363 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.817-2.045a1 1 0 00-1.175 0l-2.817 2.045c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
  </svg>
);

const Flash_Sale_Hover_product_Card: React.FC<HoverCardProps> = ({ item }) => {
  const { symbol, rate = 1 } = useCurrencyStore();
  const filledStars = Math.max(0, Math.min(5, Math.round(Number(item.rating) || 0)));
  const stars = [1, 2, 3, 4, 5].map((i) => i <= filledStars);
  const reviewCount = Number(item.reviews) || 0;
  const productHref = item.slug ? getProductPath(item as { slug: string; category_slug?: string; subcategory_slug?: string }) : null;

  const content = (
    <div className="w-full bg-white text-left">
      {/* Header Info Block */}
      <div className="flex gap-4 mb-3 relative">
        {/* Badge Inside Popup */}
        <span className="absolute top-1 left-1 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase z-10">
          {item.off}
        </span>

        <div className="w-24 h-24 relative shrink-0 border border-gray-100 rounded-lg overflow-hidden bg-gray-50">
          <img
            src={
              // Same rules as the main flash-sale card — never point at a missing file
              !item.image
                ? "/assets/home/premium_collection/8a94a27bd306859ae9b600c037a4132590040eeb.jpg"
                : item.image.startsWith("http") || item.image.startsWith("/")
                  ? item.image
                  : `/assets/home/hot_sale/${item.image}`
            }
            alt={item.weight ? `${item.title} ${item.weight}` : item.title}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex flex-col justify-between py-1 min-w-0">
          <h4 className="text-base font-semibold text-gray-800 leading-tight line-clamp-2">
            {item.title}
            {item.weight &&
            !item.title
              .toLowerCase()
              .includes(String(item.weight).toLowerCase().trim())
              ? ` ${item.weight}`
              : ""}
          </h4>

          <div className="flex items-baseline space-x-1.5 my-1">
            <span className="text-2xl font-black text-orange-500">
              {symbol}{(item.base_price * rate).toFixed(2)}
            </span>
            {item.oldPrice > item.base_price && (
              <span className="text-sm text-gray-400 line-through">
                {symbol}{(item.oldPrice * rate).toFixed(2)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <div className="flex">
              {stars.map((filled, index) => (
                <StarIcon key={index} filled={filled} />
              ))}
            </div>
            <span className="text-xs text-gray-500 font-medium">({reviewCount})</span>
          </div>
        </div>
      </div>

      <hr className="border-gray-100 my-3" />

      {/* Feature Tags Container — plain text only (no raw HTML chips) */}
      {item.qualities.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {item.qualities
            .flatMap((q) => stripHtml(String(q)).split(","))
            .map((tag) => tag.trim())
            .filter(Boolean)
            .slice(0, 4)
            .map((tag, index) => (
            <span
              key={index}
              className="px-2.5 py-0.5 text-[11px] font-medium text-gray-600 rounded-md bg-gray-100 border border-gray-200 truncate max-w-[150px]"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Shortened Description Blocks */}
      {item.description ? (
        <p className="text-gray-500 text-xs leading-relaxed line-clamp-4">
          {stripHtml(item.description)}
        </p>
      ) : null}
    </div>
  );

  if (!productHref) return content;

  return (
    <Link href={productHref} className="block">
      {content}
    </Link>
  );
};
/* const Flash_Sale_Hover_product_Card: React.FC<HoverCardProps> = ({
  item,
  setHoveredId,
}) => {
  const stars = [1, 2, 3, 4, 5].map((i) => i <= item.rating);

  return (
    <div
      className="max-w-lg mx-auto bg-white shadow-xl rounded-xl p-4 border border-gray-100   hover-card"
      onMouseLeave={() => setHoveredId(null)}
    >
      
      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="w-28 h-28 relative shrink-0">
          <img
            src={
              item.image.startsWith("http")
                ? item.image
                : `/assets/home/hot_sale/${item.image}`
            }
            alt={item.title}
            className="w-full h-full object-cover rounded-lg border border-gray-200"
          />
        </div>

         

        <div className="grow">
          <h4 className="text-xl font-serif font-semibold text-gray-800 ">
            {item.title}
          </h4>

          <div className="flex items-baseline space-x-2 mb-3">
            <span className="text-4xl font-bold text-orange-500">
              {item.base_price}
            </span>
            <span className="text-xl text-gray-400 line-through">
              {item.oldPrice}
            </span>
          </div>

          <div className="flex items-center">
            {stars.map((filled, index) => (
              <StarIcon key={index} filled={filled} />
            ))}
            <span className="ml-2 text-gray-600">({item.rating})</span>
          </div>
        </div>
      </div>

      <hr className="  " />

  
      <div className="flex flex-wrap gap-2 mb-3">
        {item.qualities.map((tag, index) => (
          <span
            key={index}
            className="px-3  text-sm font-medium text-gray-700  rounded-full border bg-gray-300 border-gray-200 shadow-sm"
          >
            {tag}
          </span>
        ))}
      </div>

      <p className="text-gray-600 text-sm leading-relaxed ">
        {item.description}
      </p>
    </div>
  );
};
 */
export default Flash_Sale_Hover_product_Card;
