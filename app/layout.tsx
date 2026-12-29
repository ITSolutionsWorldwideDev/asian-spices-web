// app/layout.tsx

import type { Metadata } from "next";
import { headers } from "next/headers";
import Providers from "@/components/providers/Providers";
import GlobalLoader from "@/components/ui/GlobalLoader";
import Nav from "@/components/layout/Nav";
import ConditionalFooter from "@/components/layout/ConditionalFooter";
import { getShopCategories } from "@/lib/dbactions/categories";
import { getCurrencies } from "@/lib/dbactions/currencies";
import GoogleTagManager, {
  GoogleTagManagerBody,
  GoogleTagManagerHead,
} from "@/components/seo/GoogleTagManager";
import { MetaPixelHead, MetaPixelBody } from "@/components/seo/MetaPixel";
import CountryChangeModal from "@/components/ui/CountryChangeModal";
import CartToast from "@/components/ui/CartToast";
import HolidayNoticeModal from "@/components/ui/HolidayNoticeModal";
import { getSiteBaseUrl } from "@/lib/seo/sitemap-urls";
import { getLocalBusinessJsonLd } from "@/lib/seo/schema";
import { getSiteReviewsSummary } from "@/lib/dbactions/products";
import JsonLd from "@/components/seo/JsonLd";
import "./globals.css";

function normalizeCanonicalPath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const pathname = headerList.get("x-pathname") || "/";

  return {
    metadataBase: new URL(getSiteBaseUrl()),
    alternates: {
      canonical: normalizeCanonicalPath(pathname),
    },
    title: "Asian Grocery Store & Supermarket Online | Asian Spices online",
    description:
      "Shop premium Asian spices at grocery store & Supermarket: spices, rice, lentils, snacks and everyday essentials from across Asia, picked for your kitchen",
    keywords:
      "estimates, business management, responsive admin,",
    icons: {
      // Absolute path is required — relative "favicon.ico" resolves to
      // /{category}/favicon.ico on nested routes and causes SEO 404s.
      icon: "/favicon.ico",
      shortcut: "/favicon.ico",
      apple: "/favicon.ico",
    },
    openGraph: {
      title: "Asian Spices",
      description:
        "Asian Spices is your trusted online destination for premium Asian spices, authentic ingredients, recipes, and kitchen essentials.",
      url: "https://www.asianspices.online",
      siteName: "Asian Spices",
      images: [
        {
          url: "https://www.asianspices.online/assets/as-thumbnail.png",
          width: 1200,
          height: 630,
          alt: "Asian Spices - Authentic Asian Groceries & Spices Online",
        },
      ],
      locale: "en_NL",
      type: "website",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Overall store rating — shown on every page via LocalBusiness AggregateRating.
  // Product pages still emit a separate Product schema with that product's rating only.
  // Categories + currencies loaded here so Nav / CurrencyProvider can SSR without client fetch.
  const [headerList, siteReviews, initialShopCategories, initialCurrencies] =
    await Promise.all([
      headers(),
      getSiteReviewsSummary(),
      getShopCategories(),
      getCurrencies(),
    ]);
  const pathname = headerList.get("x-pathname") || "/";

  // Only load production GA4/GTM tags on the live domain so dev/localhost test orders cannot pollute transaction_id stats
  const requestHost = (
    headerList.get("x-forwarded-host") ||
    headerList.get("host") ||
    ""
  )
    .split(":")[0]
    .toLowerCase();
  const isProdAnalyticsHost =
    requestHost === "www.asianspices.online" ||
    requestHost === "asianspices.online";

  return (
    <html lang="en-NL" suppressHydrationWarning>
      <head>
        {/* GTM must be as high as possible in <head> for Search Console verification */}
        <GoogleTagManagerHead />
        {/* Site-wide LocalBusiness + overall AggregateRating (omitted on /download-app since online-only app landing page) */}
        {pathname !== "/download-app" && (
          <JsonLd data={getLocalBusinessJsonLd(siteReviews)} />
        )}
        {/* Meta Pixel Code */}
        <MetaPixelHead />
      </head>
      <body>
        {/* GTM noscript must be immediately after opening <body> */}
        {isProdAnalyticsHost && <GoogleTagManagerBody />}
        <MetaPixelBody />

        {isProdAnalyticsHost && <GoogleTagManager />}

        <Providers initialCurrencies={initialCurrencies}>
          <GlobalLoader />
          <Nav initialShopCategories={initialShopCategories} />
          {children}
          {/* Shared footer — hidden on auth/cart/checkout and other no-footer routes */}
          <ConditionalFooter />
          <CountryChangeModal />
          <CartToast />
          <HolidayNoticeModal />
        </Providers>
      </body>
    </html>
  );
}
