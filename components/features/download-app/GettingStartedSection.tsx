import React from "react";
import Image from "next/image";
import { FaShoppingCart, FaUserCircle } from "react-icons/fa";
import { LuDownload } from "react-icons/lu";
import { lobster } from "./fonts";

const STEPS = [
  {
    icon: LuDownload,
    title: "1. Download the App",
    description: "Get the Asian Spices app from the App Store or Google Play.",
  },
  {
    icon: FaUserCircle,
    title: "2. Create Your Account",
    description:
      "Sign up with your email, or log in with your existing Asian Spices account.",
  },
  {
    icon: FaShoppingCart,
    title: "3. Start Shopping and Cooking",
    description:
      "Browse groceries, save your favourites and explore recipes. Delivery is free on orders from €29.95.",
  },
];

export default function GettingStartedSection() {
  return (
    <section className="container mx-auto px-4 pt-4 pb-14 sm:px-6 sm:pt-6 sm:pb-16 lg:px-8">
      {/* Section Header */}
      <div className="mx-auto max-w-2xl text-center">
        <h2
          className={`${lobster.className} text-3xl font-normal leading-tight text-zinc-950 sm:text-4xl lg:text-[42px]`}
        >
          How to Get Started
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-zinc-500 sm:text-[13px]">
          Start shopping in three simple steps.
        </p>
      </div>

      {/* 3 Step Cards aligned cleanly across the full section width */}
      <div className="relative mt-8 w-full sm:mt-10 lg:px-4">
        <div
          className="pointer-events-none absolute top-8 right-[15%] left-[15%] z-0 hidden h-[2px] md:block"
          style={{ backgroundColor: "#F78B00" }}
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-8 lg:gap-12">
          {STEPS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="flex flex-col rounded-2xl border border-zinc-100 bg-white p-6 sm:p-7"
              style={{
                boxShadow: "0 10px 30px -6px rgba(0, 0, 0, 0.08)",
              }}
            >
              <div className="flex items-center gap-3.5 border-b border-zinc-100 pb-4">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500"
                  style={{
                    backgroundColor: "#FFF0D6",
                    color: "#F78B00",
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-[15px] font-bold text-zinc-900 sm:text-base">
                  {title}
                </h3>
              </div>

              <p className="mt-4 text-[13px] leading-relaxed text-zinc-500 sm:text-sm">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* App Screenshots Showcase */}
      <div className="mt-10 sm:mt-12">
        <h2 className="sr-only">See the Asian Spices App in Action</h2>
        <div className="w-full overflow-hidden rounded-2xl">
          <Image
            src="/assets/download-app/app-showcase.png"
            alt="Asian Spices app home screen, categories, product pages, recipe reels, and order tracking"
            width={1650}
            height={550}
            loading="lazy"
            className="block h-auto w-full object-cover"
          />
        </div>
        <p className="mt-3 text-center text-xs text-zinc-500 sm:text-[13px]">
          A quick look inside the Asian Spices app: home, categories, product
          pages, recipes and order tracking.
        </p>
      </div>
    </section>
  );
}
