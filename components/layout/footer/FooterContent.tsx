// components/layout/footer/FooterContent.tsx

import Image from "next/image";
import Link from "next/link";
import {
  FaFacebookF,
  FaInstagram,
  FaYoutube,
  FaTiktok,
} from "react-icons/fa";
import { Mail, MapPin } from "lucide-react";
import SubscribeNewsletter from "./SubscribeNewsletter";

const TICKER_ITEMS = [
  "FRESHNESS GUARANTEED",
  "DELIVERED ACROSS NL",
  "AUTHENTIC ASIAN FLAVORS",
  "FREE RECIPES INCLUDED",
] as const;

const SOCIAL_LINKS = [
  {
    label: "Facebook",
    href: "https://www.facebook.com/asianspices.online/",
    Icon: FaFacebookF,
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/asianspicessocial/",
    Icon: FaInstagram,
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@asianspices.online?lang=en",
    Icon: FaTiktok,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@asianspices.online",
    Icon: FaYoutube,
  },
] as const;

const QUICK_LINKS = [
  { label: "About Us", href: "/about-us" },
  { label: "Our Products", href: "/products" },
  { label: "Recipes", href: "/recipes" },
  { label: "Download App", href: "/download-app" },
  // { label: "Blog", href: "/recipes" },
  { label: "Contact", href: "/contact-us" },
] as const;

const CUSTOMER_SERVICE = [
  { label: "Terms & Conditions", href: "/terms-conditions" },
  { label: "Shipping Info", href: "/shipping-info" },
  { label: "Returns & Refunds", href: "/return-&-refund-policy" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "FAQ", href: "/faqs" },
] as const;

const PAYMENT_LOGOS = [
  { label: "iDEAL", src: "/assets/payment/ideal.svg", width: 56, height: 28 },
  { label: "Klarna", src: "/assets/payment/klarna.svg", width: 72, height: 28 },
  { label: "Wero", src: "/assets/payment/wero.svg", width: 72, height: 28 },
  { label: "Visa", src: "/assets/payment/visa.svg", width: 56, height: 28 },
  { label: "Mastercard", src: "/assets/payment/mastercard.svg", width: 48, height: 28 },
  { label: "American Express", src: "/assets/payment/amex.svg", width: 56, height: 28 },
] as const;

function TickerBar() {
  const sequence = [...TICKER_ITEMS, ...TICKER_ITEMS];

  return (
    <div className="overflow-hidden border-b border-white/10 bg-[#1a1a1a] py-3">
      <div className="animate-marquee flex w-max items-center gap-6 whitespace-nowrap text-[11px] font-medium tracking-[0.14em] text-white/70 uppercase sm:text-xs">
        {sequence.map((item, index) => (
          <span key={`${item}-${index}`} className="inline-flex items-center gap-6">
            <span>{item}</span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" aria-hidden />
          </span>
        ))}
      </div>
    </div>
  );
}

const FooterContent = () => {
  return (
    // NOTE: Yahan se 'overflow-hidden' hata diya hai aur bottom padding add ki hai taake kuch bhi cut na ho
    <div className="relative z-10 mt-20 w-full bg-[#141414] text-white pb-28 sm:pb-20 xl:pb-10">
      <TickerBar />

      {/* Newsletter */}
      <div className="container mx-auto px-6 py-12 text-center md:py-16">
        <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl md:text-[2rem]">
          Subscribe to Our Newsletter
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-white/55 sm:text-[15px]">
          Get exclusive deals, recipes, and spice tips delivered to your inbox
        </p>
        <div className="mx-auto mt-8 max-w-2xl">
          <SubscribeNewsletter variant="dark" />
        </div>
      </div>

      <div className="container mx-auto border-t border-white/10 px-4 sm:px-6 lg:px-8">
        {/* Main columns with mobile divider lines */}
        <div className="grid grid-cols-1 gap-8 py-10 sm:grid-cols-2 sm:gap-10 sm:py-12 lg:grid-cols-4 lg:gap-8">
          {/* Brand */}
          <div className="border-b border-white/10 pb-8 sm:border-b-0 sm:pb-0">
            <Link href="/" className="mb-5 inline-block">
              <Image
                src="/assets/logo/Group 87.png"
                alt="Asian Spices Logo"
                width={180}
                height={70}
                priority={false}
                className="h-14 w-auto object-contain sm:h-16"
              />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-white/60">
             Our story began with the people, traditions, and authentic flavours of Asia finding a home across Europe. Over the decades, these rich culinary traditions have shaped our understanding of spices, ingredients, and the art of bringing people together through food. Today, we carry that legacy forward, bringing generations of knowledge, authentic Asian flavours, and a passion for quality to kitchens everywhere.
            </p>
            <div className="mt-6 flex items-center gap-3">
              {SOCIAL_LINKS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm text-white transition hover:border-orange-500/50 hover:bg-orange-500 hover:text-white active:scale-95"
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="border-b border-white/10 pb-8 sm:border-b-0 sm:pb-0">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold tracking-wider text-white uppercase sm:text-base">
              <span className="h-3.5 w-1 rounded-full bg-orange-500" aria-hidden />
              <span>Quick Links</span>
            </h3>
            <ul className="space-y-3" suppressHydrationWarning>
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="inline-block text-sm text-white/60 transition hover:translate-x-1 hover:text-orange-400"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Service */}
          <div className="border-b border-white/10 pb-8 sm:border-b-0 sm:pb-0">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold tracking-wider text-white uppercase sm:text-base">
              <span className="h-3.5 w-1 rounded-full bg-orange-500" aria-hidden />
              <span>Customer Service</span>
            </h3>
            <ul className="space-y-3" suppressHydrationWarning>
              {CUSTOMER_SERVICE.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="inline-block text-sm text-white/60 transition hover:translate-x-1 hover:text-orange-400"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Get In Touch */}
          <div>
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold tracking-wider text-white uppercase sm:text-base">
              <span className="h-3.5 w-1 rounded-full bg-orange-500" aria-hidden />
              <span>Get In Touch</span>
            </h3>
            <ul className="space-y-3 text-sm text-white/60" suppressHydrationWarning>
              <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 transition hover:border-white/20 sm:border-0 sm:bg-transparent sm:p-0">
                <Mail
                  className="mt-0.5 h-4 w-4 shrink-0 text-orange-500"
                  aria-hidden
                />
                <a
                  href="mailto:Support@asianspices.online"
                  className="break-all transition hover:text-orange-400"
                >
                  Support@asianspices.online
                </a>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 transition hover:border-white/20 sm:border-0 sm:bg-transparent sm:p-0">
                <a
                  href="https://maps.app.goo.gl/Qaw4W3sgskPEXyx56"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="View location on Google Maps"
                  className="mt-0.5 shrink-0 text-orange-500 transition hover:text-orange-400"
                >
                  <MapPin className="h-4 w-4" aria-hidden />
                </a>
                <a
                  href="https://maps.app.goo.gl/Qaw4W3sgskPEXyx56"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="leading-relaxed transition hover:text-orange-400"
                >
                  <span className="sm:block">Slakkenveen 341</span>
                  <span className="inline sm:hidden">, </span>
                  <span className="sm:block">3205 GK Spijkenisse</span>
                  <span className="inline sm:hidden">, </span>
                  <span className="sm:block">Netherlands</span>
                </a>
              </li>
            </ul>

            {/* Clickable Stichting Webshop Keurmerk trustmark badge */}
            <div className="mt-5">
              <a
                href="https://www.keurmerk.info/webwinkel/?key=19875"
                target="_blank"
                rel="noopener noreferrer"
                title="Stichting Webshop Keurmerk"
                aria-label="Stichting Webshop Keurmerk - Veilig en Betrouwbaar"
                className="inline-flex items-center rounded-lg bg-white px-3 py-1.5 shadow-sm transition hover:opacity-90"
              >
                <Image
                  src="/assets/trust/webshop-keurmerk.png"
                  alt="Stichting Webshop Keurmerk"
                  width={160}
                  height={50}
                  className="h-9 w-auto sm:h-10"
                  unoptimized
                />
              </a>
            </div>
          </div>
        </div>

        {/* Partners Hub & Supported Payment Logos row */}
        <div className="flex flex-col gap-4 border-t border-white/10 py-5 text-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/55 sm:text-sm">
            <span>
              KVK #: <strong className="font-medium text-white/75">42041922</strong>
            </span>
            <span className="text-white/25 hidden sm:inline">|</span>
            <span>
              BTW (VAT) Number:{" "}
              <strong className="font-medium text-white/75">NL869440317B01</strong>
            </span>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            aria-label="Supported payment methods"
          >
            {PAYMENT_LOGOS.map((logo) => (
              <span
                key={logo.label}
                className="inline-flex h-8 items-center justify-center rounded-md bg-white px-2.5 py-1 shadow-xs"
              >
                <Image
                  src={logo.src}
                  alt={logo.label}
                  width={logo.width}
                  height={logo.height}
                  className="h-5 w-auto object-contain"
                  unoptimized
                />
              </span>
            ))}
          </div>

          <Link
            href="/partnerplatform"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 underline underline-offset-4 transition hover:text-orange-300 sm:text-sm sm:text-white"
          >
            <span>Go To The Partners Hub</span>
            <span aria-hidden>→</span>
          </Link>
        </div>

        {/* Bottom credit — Powered by + logo */}
        <div className="flex flex-col gap-4 border-t border-white/10 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="text-xs text-white/45 sm:text-sm" suppressHydrationWarning>
            © {new Date().getFullYear()} Asian Spices. All rights reserved.
          </p>

          <a
            href="https://www.itsolutionsworldwide.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 opacity-90 transition hover:opacity-100 sm:ml-auto"
            aria-label="Powered by IT Solutions Worldwide"
          >
            <span className="text-xs leading-snug text-white/70 sm:text-sm">
              Powered by{" "}
              <span className="text-white/90 underline underline-offset-4">
                IT Solutions Worldwide
              </span>
            </span>
            <Image
              src="/assets/footer/it-solutions-worldwide-logo-white.png"
              alt="IT Solutions Worldwide"
              width={140}
              height={50}
              className="h-7 w-auto object-contain sm:h-8"
              unoptimized
            />
          </a>
        </div>
      </div>
    </div>
  );
};

export default FooterContent;