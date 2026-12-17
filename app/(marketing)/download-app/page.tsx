import React from "react";
import type { Metadata } from "next";
import DownloadAppPage from "@/components/features/download-app/DownloadAppPage";
import JsonLd from "@/components/seo/JsonLd";
import { getDownloadAppJsonLd } from "@/lib/seo/schema";

export const metadata: Metadata = {
  title: "Download the Asian Spices App | Asian Grocery Shopping NL",
  description:
    "Get the free Asian Spices app for iPhone and Android. Shop 1,700+ South Asian groceries, find recipes and save with app offers. Free NL delivery from €29.95.",
  keywords: [],
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: "/download-app",
  },
  openGraph: {
    title: "Download the Asian Spices App",
    description:
      "Shop South Asian groceries, discover recipes and get app offers. Free delivery in the Netherlands from €29.95.",
    url: "/download-app",
    type: "website",
  },
};

export default function Page() {
  return (
    <>
      <JsonLd data={getDownloadAppJsonLd()} />
      <DownloadAppPage />
    </>
  );
}
