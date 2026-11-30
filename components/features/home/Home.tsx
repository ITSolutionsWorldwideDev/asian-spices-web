// apps/web/components/layout/home/Home.tsx

import React from "react";
import Image from "next/image";
import Header from "./Header";
// import AnnouncementBar from "./AnnouncementBar";
// import Collections from "./Collections";
import FlashSale from "./FlashSale";
import ExploreTheCollection from "./ExploreTheCollection";
import {
  getFlashSaleProducts,
  getHomeReviews,
  getProducts,
} from "@/lib/dbactions/products";
import { getShopCategories } from "@/lib/dbactions/categories";
import { getTaxRules } from "@/lib/dbactions/tax-rules";
import { getHomeRecipes } from "@/lib/dbactions/recipes";
// import Premium_Spice_Collection from "./PremiumSpiceCollection";
// import Smart_Appliances from "./SmartAppliances";
import Story from "./Story";
// import Spicy_Story from "./SpicyStory";
import RecipeUploadDiscover from "./RecipeUploadDiscover";
import WhyChooseUs from "./WhyChooseUs";
import HomeFaqs from "./HomeFaqs";
import Reviews from "@/components/features/reviews/Reviews";
import RegisterOnAppModal from "@/components/ui/RegisterOnAppModal";
import DeferredMount from "@/components/ui/DeferredMount";
// import HeadingDescription from "@/components/ui/HeadingDescription";

function SectionSkeleton({ className = "h-64" }: { className?: string }) {
  return (
    <div
      className={`container mx-auto my-10 animate-pulse rounded-2xl bg-gray-100 ${className}`}
      aria-hidden
    />
  );
}

export default async function Homei() {
  // Await in the page HTML (not Suspense) so sections are visible with JS off
  const [
    flashSaleProducts,
    initialTaxRules,
    initialCategories,
    exploreProducts,
    homeRecipes,
    homeReviews,
  ] = await Promise.all([
    getFlashSaleProducts("NL"),
    getTaxRules("NL"),
    getShopCategories(),
    getProducts({
      category: "all",
      limit: 10,
      page: 1,
      countryCode: "NL",
      sort: "newest",
    }),
    getHomeRecipes(3),
    getHomeReviews(),
  ]);

  return (
    <div className="bg-white">
      {/* Hero + nav paint first — nothing DB-related above the fold */}
      <Header />
      {/* <AnnouncementBar /> */}

      <div className="container relative mx-auto min-w-0 overflow-hidden">
        <Image
          src="/assets/home/collections/collection-bg.webp"
          alt="Decorative spice pattern with star anise, cloves, and peppercorns"
          fill
          sizes="(max-width: 1280px) 100vw, 1280px"
          className="pointer-events-none object-cover opacity-35 blur-[2px]"
          priority={false}
        />
        <div className="relative bg-white/85">
          {/* Flash sale shell is static; product cards fetch client-side inside */}
          <div className="px-3 pt-10 pb-2 sm:px-4 sm:pt-14 sm:pb-4 md:pt-20 md:pb-6">
            <div className="min-w-0 max-w-full px-4">
              {/* <HeadingDescription
                heading="Explore Our Collection"
                description="Discover authentic recipes from across Asia, each category carefully curated for quality and flavor."
              /> */}
              <FlashSale
                initialProducts={flashSaleProducts}
                initialTaxRules={initialTaxRules}
              />
              <ExploreTheCollection
                initialCategories={initialCategories}
                initialProducts={exploreProducts}
                initialTaxRules={initialTaxRules}
              />
              <RecipeUploadDiscover initialRecipes={homeRecipes} />
            </div>
          </div>

          {/* Category cards — own Suspense so they don't block sections below */}
          {/* <Suspense fallback={<SectionSkeleton className="h-96" />}>
            <Collections />
          </Suspense> */}

          {/* Mid-page: defer heavy product-card island until near viewport */}
          {/* <DeferredMount
            rootMargin="250px"
            fallback={<SectionSkeleton className="h-80" />}
          >
            <Premium_Spice_Collection />
          </DeferredMount>

          <DeferredMount
            rootMargin="250px"
            fallback={<SectionSkeleton className="h-[480px]" />}
          >
            <Smart_Appliances />
          </DeferredMount> */}

          {/* Render directly so this section is in the HTML with JS off */}
          <Story />

          {/* <Suspense fallback={<SectionSkeleton className="h-96" />}>
            <Spicy_Story />
          </Suspense> */}

          <WhyChooseUs />

          {/* <HomeFaqs /> */}

          {/* Render directly so reviews are in the HTML with JS off */}
          <Reviews initialReviews={homeReviews} />
        </div>
      </div>

      {/* Modal after first paint — idle so empty sentinel still mounts */}
      <DeferredMount strategy="idle" idleTimeoutMs={3000} fallback={null}>
        <RegisterOnAppModal />
      </DeferredMount>
    </div>
  );
}
