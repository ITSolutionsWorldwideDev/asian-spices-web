// ProductImageGallery.tsx

"use client";

import Image from "next/image";
import { useState } from "react";

interface Props {
  images: string[];
  name: string;
  badge?: string;
}

export default function ProductImageGallery({ images, name, badge }: Props) {
  const fallback = "/assets/spices/spices-1.png";

  const safeImages = images && images.length > 0 ? images : [fallback];

  const [activeImage, setActiveImage] = useState<string>(
    safeImages[0] || fallback,
  );
  const [zoomStyle, setZoomStyle] = useState<any>({});

  // Desktop zoom follows mouse; touch users just tap thumbs
  const handleMouseMove = (e: any) => {
    const { left, top, width, height } =
      e.currentTarget.getBoundingClientRect();

    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;

    setZoomStyle({
      transformOrigin: `${x}% ${y}%`,
      transform: "scale(2)",
    });
  };

  const resetZoom = () => {
    setZoomStyle({
      transform: "scale(1)",
    });
  };

  return (
    <div className="w-full">
      {/*
        Figma main frame: square, light gray border, generous padding
        around the product photo (not edge-to-edge).
      */}
      <div
        className="relative w-full aspect-square cursor-zoom-in overflow-hidden rounded-[14px] border border-[#E5E7EB] bg-white"
        onMouseMove={handleMouseMove}
        onMouseLeave={resetZoom}
      >
        {badge ? (
          <span className="absolute left-3 top-3 z-10 rounded-full border border-amber-100 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-amber-800 shadow-xs sm:left-4 sm:top-4 sm:text-xs">
            {badge}
          </span>
        ) : null}
        <Image
          src={activeImage}
          alt={name}
          fill
          sizes="(max-width: 1024px) 100vw, 520px"
          className="object-contain p-4 transition-transform duration-200 sm:p-5 lg:p-6"
          style={zoomStyle}
          priority
        />
      </div>

      {/* Thumbnails — ~1/4 of main frame width in Figma */}
      {safeImages.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide sm:mt-3.5 sm:gap-3">
          {safeImages.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveImage(img)}
              className={`relative h-[72px] w-[72px] shrink-0 cursor-pointer overflow-hidden rounded-[10px] border bg-white p-1.5 transition sm:h-[88px] sm:w-[88px]
                ${activeImage === img ? "border-2 border-[#F18A00]" : "border border-[#E5E7EB] hover:border-gray-300"}`}
            >
              <Image
                src={img}
                alt={`${name}-${idx}`}
                fill
                className="object-contain p-1"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
