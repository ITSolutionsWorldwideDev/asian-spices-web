"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FiChevronRight, FiClock, FiMinus, FiPlus } from "react-icons/fi";
import { lobster } from "./fonts";

interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

const APP_FAQS: FaqItem[] = [
  {
    question: "Is the Asian Spices app free?",
    answer: (
      <>
        Yes. The Asian Spices app is free to download on the{" "}
        <a
          href="https://play.google.com/store/apps/details?id=online.asianspices.app"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline"
          style={{ color: "#F78B00" }}
        >
          App Store
        </a>{" "}
        and{" "}
        <a
          href="https://play.google.com/store/apps/details?id=online.asianspices.app"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline"
          style={{ color: "#F78B00" }}
        >
          Google Play
        </a>
        . You only pay for the groceries you order.
      </>
    ),
  },
  {
    question: "Where can I download the Asian Spices app?",
    answer: (
      <>
        Download it from the{" "}
        <a
          href="https://play.google.com/store/apps/details?id=online.asianspices.app"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline"
          style={{ color: "#F78B00" }}
        >
          App Store
        </a>{" "}
        for iPhone or from{" "}
        <a
          href="https://play.google.com/store/apps/details?id=online.asianspices.app"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium underline"
          style={{ color: "#F78B00" }}
        >
          Google Play
        </a>{" "}
        for Android. Search for &quot;Asian Spices&quot; or use the buttons on
        this page.
      </>
    ),
  },
  {
    question: "Can I use my website account in the app?",
    answer:
      "Yes. Log in with the same email and password you use on asianspices.online. Your orders and details are in one account.",
  },
  {
    question: "How much is delivery when I order in the app?",
    answer: (
      <>
        Delivery in the Netherlands is free on orders from €29.95. Below that it
        costs €6.95, and the minimum order is €10. See our{" "}
        <Link
          href="/shipping-info"
          className="font-medium underline"
          style={{ color: "#F78B00" }}
        >
          Shipping Info
        </Link>{" "}
        page for full details.
      </>
    ),
  },
  {
    question: "When will my order arrive?",
    answer:
      "Orders placed before 11:00 on a business day are dispatched the same day. Delivery takes 3 to 4 business days after dispatch.",
  },
  {
    question: "Do you deliver outside the Netherlands?",
    answer:
      "Not yet. Asian Spices currently delivers within the Netherlands only.",
  },
  {
    question: "How do I pay in the app?",
    answer: "You can pay securely with iDEAL or bank transfer.",
  },
  {
    question: "Are prices in the app the same as on the website?",
    answer:
      "Yes. Prices are the same as on the website, except for offers marked as app-only.",
  },
];

export default function FaqSection() {
  // First FAQ opens by default; all answers stay rendered in SSR HTML for SEO
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <section className="container mx-auto px-4 pt-4 pb-16 sm:px-6 sm:pt-6 sm:pb-20 lg:px-8">
      {/* Header */}
      <div className="mx-auto max-w-2xl text-center">
        <p
          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wide"
          style={{ backgroundColor: "#FFF0D6", color: "#F78B00" }}
        >
          <FiClock className="h-3 w-3" aria-hidden="true" />
          <span>Need a little help?</span>
        </p>

        <h2
          className={`${lobster.className} mt-2.5 text-3xl font-normal leading-tight text-zinc-950 sm:text-4xl lg:text-[42px]`}
        >
          Asian Spices App FAQs
        </h2>
        <p className="mt-1.5 text-xs text-zinc-500 sm:text-[13px]">
          Quick answers for a smooth download and shopping experience.
        </p>
      </div>

      {/* Accordion List */}
      <div className="mx-auto mt-8 max-w-4xl space-y-3">
        {APP_FAQS.map((faq, index) => {
          const isOpen = openIndex === index;
          return (
            <div key={faq.question} className="overflow-hidden rounded-xl">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? -1 : index)}
                  className="relative z-10 flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl px-5 py-3.5 text-left transition-opacity hover:opacity-95 sm:px-6 sm:py-4"
                  style={{ backgroundColor: "#FCAE33" }}
                >
                  <span className="text-sm font-bold text-zinc-950 sm:text-[15px]">
                    {faq.question}
                  </span>
                  {isOpen ? (
                    <FiMinus
                      className="h-4 w-4 shrink-0 text-zinc-950"
                      aria-hidden="true"
                    />
                  ) : (
                    <FiPlus
                      className="h-4 w-4 shrink-0 text-zinc-950"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </h3>

              {/* Always present in SSR HTML so search engines index closed FAQ answers */}
              <div
                className={
                  isOpen
                    ? "-mt-2 rounded-b-xl border border-t-0 border-zinc-200 bg-white px-5 pt-5 pb-4 text-left text-xs leading-relaxed text-zinc-600 sm:px-6 sm:text-[13px]"
                    : "hidden"
                }
              >
                <p>{faq.answer}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* View All FAQs Link */}
      <div className="mt-7 text-center">
        <Link
          href="/faqs"
          className="inline-flex items-center gap-1 text-xs font-bold text-zinc-950 transition hover:text-orange-600 sm:text-sm"
        >
          <span>View All FAQs</span>
          <FiChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
