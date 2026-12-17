import React from "react";
import Link from "next/link";
import { FaBell, FaGift, FaShoppingCart } from "react-icons/fa";
// import { FaApple } from "react-icons/fa";
import { LuChefHat } from "react-icons/lu";
import { lobster } from "./fonts";

const FEATURE_CARDS = [
  {
    icon: LuChefHat,
    title: "Explore Recipes",
    href: "/recipes",
    description:
      "Find Pakistani, Indian and Surinamese recipes with clear steps, then add the ingredients to your basket. Upload and share your own recipes too.",
  },
  {
    icon: FaShoppingCart,
    title: "Shop with Ease",
    description:
      "Browse 1,700+ products from brands like Shan, National, TRS and Heera. See clear prices and pack sizes, and check out in a few taps.",
  },
  {
    icon: FaBell,
    title: "Exclusive App Offers",
    description:
      "Get deals that are only in the app, and earn rewards when you share your recipes. Turn on notifications so you never miss one.",
  },
  {
    icon: FaGift,
    title: "Stay Inspired",
    description:
      "Get new recipe ideas and plan your monthly grocery shop in one place, so your kitchen is always stocked.",
  },
];

export default function FeaturesSection() {
  return (
    <section className="container mx-auto px-4 pt-6 pb-12 sm:px-6 sm:pt-8 sm:pb-16 lg:px-8">
      {/* Section Header */}
      <div className="mx-auto max-w-2xl text-center">
        <h2
          className={`${lobster.className} text-3xl font-normal leading-tight text-zinc-950 sm:text-4xl lg:text-[42px]`}
        >
          A World of Flavours, a Tap Away
        </h2>
        <p className="mx-auto mt-2.5 max-w-xl text-xs leading-relaxed text-zinc-500 sm:text-[13px]">
          From everyday masalas to your favourite snacks, the app makes it easy
          to find what you need for tonight&apos;s dinner and your monthly shop.
        </p>
      </div>

      {/* 4 Feature Cards */}
      <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-9 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {FEATURE_CARDS.map(({ icon: Icon, title, description, href }) => (
          <div
            key={title}
            className="flex flex-col rounded-2xl border border-zinc-100 bg-white p-6 transition hover:-translate-y-0.5 sm:p-7"
            style={{
              boxShadow: "0 10px 30px -6px rgba(0, 0, 0, 0.08)",
            }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500"
                style={{
                  backgroundColor: "#FFF0D6",
                  color: "#F78B00",
                }}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-[15px] font-bold text-zinc-900">
                {href ? (
                  <Link href={href} className="transition hover:text-orange-600">
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </h3>
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-zinc-500">
              {description}
            </p>
          </div>
        ))}
      </div>

      {/* Orange Download Banner */}
      <div
        id="download-stores"
        className="mt-8 flex flex-col items-start justify-between gap-5 rounded-2xl bg-orange-500 px-6 py-6 text-white shadow-md sm:mt-9 sm:px-9 sm:py-6 md:flex-row md:items-center lg:px-10"
        style={{
          background: "linear-gradient(90deg, #F58000 0%, #FA8E00 100%)",
        }}
      >
        <div className="text-left">
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Download the Asian Spices App
          </h2>
          <p className="mt-1 text-xs text-white/95 sm:text-[13px]">
            Available now on Google Play. Free to download.
          </p>
        </div>

        {/* Clean matte-black store badges */}
        <div className="flex flex-wrap items-center gap-3.5 sm:gap-4">
          <a
            href="https://play.google.com/store/apps/details?id=online.asianspices.app"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Get it on Google Play"
            className="inline-flex h-[46px] items-center gap-2.5 rounded-lg border border-white/35 bg-black px-4 text-white transition-transform hover:scale-105 active:scale-95"
            style={{ backgroundColor: "#000000" }}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6 shrink-0"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M3.609 1.814L13.792 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.335V3.149c0-.517.224-.993.609-1.335z"
              />
              <path
                fill="#34A853"
                d="M17.207 8.585L13.792 12l-10.183-10.186c.385-.343.937-.455 1.448-.168l12.15 6.939z"
              />
              <path
                fill="#FBBC05"
                d="M20.692 10.576a1.64 1.64 0 0 1 0 2.848l-3.485 1.991L13.792 12l3.415-3.415 3.485 1.991z"
              />
              <path
                fill="#EA4335"
                d="M13.792 12l3.415 3.415-12.15 6.939c-.511.287-1.063.175-1.448-.168L13.792 12z"
              />
            </svg>
            <div className="flex flex-col text-left leading-none">
              <span className="text-[9px] font-medium uppercase tracking-wider text-white/90">
                GET IT ON
              </span>
              <span className="mt-0.5 text-[16px] font-semibold tracking-tight text-white">
                Google Play
              </span>
            </div>
          </a>

          {/* App Store button commented out until iOS release
          <a
            href="https://play.google.com/store/apps/details?id=online.asianspices.app"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Download on the App Store"
            className="inline-flex h-[46px] items-center gap-2 rounded-lg border border-white/35 bg-black px-4 text-white transition-transform hover:scale-105 active:scale-95"
            style={{ backgroundColor: "#000000" }}
          >
            <FaApple className="h-7 w-7 shrink-0 text-white" aria-hidden="true" />
            <div className="flex flex-col text-left leading-none">
              <span className="text-[9px] font-normal tracking-wide text-white/90">
                Download on the
              </span>
              <span className="mt-0.5 text-[16px] font-semibold tracking-tight text-white">
                App Store
              </span>
            </div>
          </a>
          */}
        </div>
      </div>

      {/* Internal link below download banner */}
      <p className="mt-4 text-center text-xs text-zinc-500 sm:text-[13px]">
        Prefer the website?{" "}
        <Link
          href="/products"
          className="font-semibold underline transition hover:text-orange-600"
          style={{ color: "#F78B00" }}
        >
          Shop all categories
        </Link>
      </p>
    </section>
  );
}
