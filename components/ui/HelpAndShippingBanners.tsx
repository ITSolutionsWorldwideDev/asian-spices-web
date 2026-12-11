// Help / shipping / payment banners used on product + checkout pages

import Link from "next/link";
import Image from "next/image";

const PAYMENT_BADGES = [
  { src: "/assets/payment/wero.svg", alt: "Wero", width: 64, height: 28 },
  { src: "/assets/payment/ideal.svg", alt: "iDEAL", width: 64, height: 28 },
  { src: "/assets/payment/paypal.svg", alt: "PayPal", width: 72, height: 24 },
  {
    src: "/assets/payment/mastercard.svg",
    alt: "Mastercard",
    width: 48,
    height: 28,
  },
  { src: "/assets/payment/visa.svg", alt: "Visa", width: 48, height: 28 },
] as const;

export default function HelpAndShippingBanners() {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-[14px]">
      {/* 1 — Need a hand? */}
      <div className="flex min-h-[84px] items-center justify-between gap-3 rounded-[12px] bg-[#F5F0E8] px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-tight text-black">
            Need a hand?
          </p>
          <p className="mt-1 text-[13px] leading-snug text-black">
            I&apos;m here to help you choose.
          </p>
        </div>
        <Link
          href="/contact-us"
          className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-[#8B5E3C] transition hover:text-[#6B4423]"
        >
          Contact Us
          <span aria-hidden>→</span>
        </Link>
      </div>

      {/* 2 — Free shipping + returns */}
      <div className="flex min-h-[84px] items-center rounded-[12px] bg-[#E8F5EC] px-4 py-4 sm:px-5">
        <div className="grid w-full grid-cols-2 items-start gap-3 sm:gap-5">
          {/* Checkmark outside text so wrapping does not break subtitle alignment */}
          <div className="flex min-w-0 items-start gap-1.5">
            <span aria-hidden className="mt-0.5 shrink-0 text-[13px] font-bold text-black sm:text-[14px]">
              ✓
            </span>
            <div className="min-w-0">
              <p className="min-h-[2.5em] text-[13px] font-bold leading-snug text-black sm:min-h-0 sm:text-[14px]">
                Free Shipping on €29.95+
              </p>
              <p className="mt-1 text-[12px] leading-snug text-black sm:text-[13px]">
                Delivered to your door
              </p>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-1.5">
            <span aria-hidden className="mt-0.5 shrink-0 text-[13px] font-bold text-black sm:text-[14px]">
              ✓
            </span>
            <div className="min-w-0">
              <p className="min-h-[2.5em] text-[13px] font-bold leading-snug text-black sm:min-h-0 sm:text-[14px]">
                14-Day Returns
              </p>
              <p className="mt-1 text-[12px] leading-snug text-black sm:text-[13px]">
                Shop with confidence
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3 — WE ACCEPT payment logos */}
      <div className="flex min-h-[84px] items-center gap-3 rounded-[12px] bg-[#F5F5F5] px-4 py-3.5 sm:gap-4 sm:px-5">
        <p className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-[#C47A2C] sm:text-xs">
          We accept
        </p>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
          {PAYMENT_BADGES.map((badge) => (
            <div
              key={badge.alt}
              className="flex h-9 items-center justify-center rounded-md border border-[#E5E7EB] bg-white px-2.5 shadow-sm sm:h-10 sm:px-3"
            >
              <Image
                src={badge.src}
                alt={badge.alt}
                width={badge.width}
                height={badge.height}
                className="h-5 w-auto object-contain sm:h-6"
                unoptimized
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
