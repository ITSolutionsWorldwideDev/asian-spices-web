"use client";

import Image from "next/image";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import type { CartBundleGroup } from "@/lib/commerce/cart-bundle-groups";
import { roundMoney } from "@/lib/commerce/pricing";

const FALLBACK_IMAGE =
  "/assets/home/premium_collection/8a94a27bd306859ae9b600c037a4132590040eeb.jpg";

export default function BundleCartLine({
  group,
  symbol,
  rate,
  editable = false,
  onDecrease,
  onIncrease,
  onRemove,
}: {
  group: CartBundleGroup;
  symbol: string;
  rate: number;
  editable?: boolean;
  onDecrease?: () => void;
  onIncrease?: () => void;
  onRemove?: () => void;
}) {
  const images = group.deal.products
    .map((product) => product.image || FALLBACK_IMAGE)
    .slice(0, 4);
  const lineTotal = group.unitPrice * group.quantity;
  const togetherTotal = group.together * group.quantity;
  const showStrike = togetherTotal > lineTotal;

  return (
    <div className="rounded-2xl border-2 border-gray-200 bg-white p-3.5 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-5">
        <Link
          href={`/bundle/${group.deal.id}`}
          className="grid h-28 w-full shrink-0 grid-cols-2 gap-1 overflow-hidden rounded-xl bg-gray-50 p-1 sm:h-24 sm:w-24"
        >
          {images.map((src, index) => (
            <span key={`${src}-${index}`} className="relative overflow-hidden rounded-md bg-white">
              <Image
                src={src}
                alt=""
                fill
                sizes="48px"
                className="object-contain p-0.5"
              />
            </span>
          ))}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <div>
              <Link href={`/bundle/${group.deal.id}`}>
                <h3 className="font-semibold text-stone-900 hover:text-orange-600">
                  {group.deal.name}
                </h3>
              </Link>
              <p className="mt-1 text-xs text-gray-500">
                Bundle of {group.deal.products.length} products
              </p>
              <ul className="mt-2 space-y-0.5 text-xs text-gray-600">
                {group.deal.products.map((product) => (
                  <li key={product.id}>{product.name}</li>
                ))}
              </ul>
            </div>

            <div className="text-sm sm:text-right">
              {showStrike && (
                <p className="text-xs text-gray-400 line-through">
                  {symbol}
                  {roundMoney(rate * togetherTotal).toFixed(2)}
                </p>
              )}
              <p className="font-semibold text-gray-900">
                {symbol}
                {roundMoney(rate * group.unitPrice).toFixed(2)}{" "}
                <span className="text-xs font-normal text-gray-500">
                  x {group.quantity}
                </span>
              </p>
              <p className="mt-1 font-semibold text-gray-900">
                Total{" "}
                <span className="text-xs font-thin text-gray-500">(Incl. Tax)</span>
                : {symbol}
                {roundMoney(roundMoney(rate * group.unitPrice) * group.quantity).toFixed(2)}
              </p>
            </div>
          </div>

          {editable && (
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex h-[44px] w-fit items-center overflow-hidden rounded-lg border border-gray-200">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${group.deal.name}`}
                  onClick={onDecrease}
                  className="flex h-full w-11 min-w-[44px] cursor-pointer items-center justify-center text-lg hover:bg-gray-100"
                >
                  −
                </button>
                <span className="w-14 text-center text-sm font-semibold">
                  {group.quantity}
                </span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${group.deal.name}`}
                  onClick={onIncrease}
                  className="flex h-full w-11 min-w-[44px] cursor-pointer items-center justify-center text-lg hover:bg-gray-100"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={onRemove}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-1 py-2 text-sm font-medium text-red-500 hover:text-red-700"
              >
                <Trash2 size={18} /> Remove
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
