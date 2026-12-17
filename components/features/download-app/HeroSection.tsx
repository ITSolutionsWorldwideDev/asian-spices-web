import React from "react";
import Image from "next/image";
import {
  FaClock,
  FaShieldAlt,
  FaShoppingBasket,
  FaTruck,
} from "react-icons/fa";
import { lobster } from "./fonts";

const HERO_HIGHLIGHTS = [
  {
    icon: FaTruck,
    line1: "Free delivery",
    line2: "from €29.95",
  },
  {
    icon: FaShoppingBasket,
    line1: "1,700+ Asian",
    line2: "groceries",
  },
  {
    icon: FaClock,
    line1: "Same-day dispatch",
    line2: "before 11:00 (business days)",
  },
  {
    icon: FaShieldAlt,
    line1: "Secure payment",
    line2: "with iDEAL",
  },
];

export default function HeroSection() {
  return (
    <section className="container mx-auto -mt-2 px-4 pt-0 pb-8 sm:-mt-2 sm:px-6 sm:pt-1 md:-mt-3 lg:mt-0 lg:px-8 lg:pt-4">
      <div className="relative overflow-hidden rounded-2xl shadow-[0_18px_45px_-12px_rgba(0,0,0,0.45)] sm:rounded-[24px]">
        {/* Decorative background banner image — loaded eagerly for hero */}
        <Image
          src="/assets/download-app/hero-banner.png"
          alt=""
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1280px"
          className="object-cover object-center"
        />

        <div className="relative z-10 flex flex-col items-center gap-6 px-6 py-8 sm:px-10 sm:py-10 lg:flex-row lg:items-center lg:gap-8 lg:px-14 lg:py-9 xl:gap-12">
          {/* Left Content */}
          <div className="flex w-full flex-col items-start text-left lg:w-[57%] lg:shrink-0">
            {/* Eyebrow label (styled <p>, never a heading) */}
            <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-white/85 sm:text-xs">
              <span className="h-px w-8 bg-white/50" aria-hidden="true" />
              <span>Asian Spices App · Download the App</span>
            </p>

            {/* Single H1 on the page in Lobster Regular */}
            <h1
              className={`${lobster.className} mt-3 text-[36px] font-normal leading-[1.08] text-white sm:text-5xl lg:text-[54px] xl:text-[62px]`}
            >
              Your Kitchen Companion
              <span className="block text-[#FFA51F]">Now in Your Pocket</span>
            </h1>

            <p className="mt-3.5 max-w-[460px] text-sm leading-relaxed text-white/80 sm:text-[15px]">
              Shop Indian, Pakistani, Bangladeshi and Surinamese groceries from
              your phone. The Asian Spices app brings 1,700+ products from 100+
              brands, step-by-step recipes and app offers together in one place.
              Order in a few taps and get free delivery in the Netherlands on
              orders from €29.95.
            </p>

            {/* Primary CTA (plain link text, not heading) */}
            <div className="mt-5">
              <a
                href="https://play.google.com/store/apps/details?id=online.asianspices.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-[#FFA51F] px-7 py-2.5 text-sm font-semibold text-zinc-950 shadow-md transition hover:bg-[#f2960d] active:scale-[0.98]"
              >
                Download the App
              </a>
            </div>

            {/* Bottom 4 trust highlights */}
            <div className="mt-7 grid w-full max-w-[480px] grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 sm:gap-x-5">
              {HERO_HIGHLIGHTS.map(({ icon: Icon, line1, line2 }) => (
                <div
                  key={line1}
                  className="flex flex-col items-center text-center"
                >
                  <Icon
                    className="h-5 w-5 text-[#FFA51F] sm:h-[22px] sm:w-[22px]"
                    aria-hidden="true"
                  />
                  <p className="mt-1.5 text-[11px] leading-snug text-white/85 sm:text-xs">
                    {line1}
                    <br />
                    {line2}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Mobile Mockup Image */}
          <div className="relative flex w-full flex-1 items-center justify-center lg:justify-start">
            <Image
              src="/assets/download-app/hero-mobiles.png"
              alt="Asian Spices app on two smartphones showing the home screen and grocery categories"
              width={430}
              height={625}
              priority
              className="h-auto w-[240px] object-contain drop-shadow-[0_22px_36px_rgba(0,0,0,0.6)] sm:w-[280px] lg:w-[300px] xl:w-[325px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
