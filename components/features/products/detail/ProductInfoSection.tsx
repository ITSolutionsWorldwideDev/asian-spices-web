// Product info section — titles, text, and nutrition come from the DB per product

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { ProductInfoBlock, ProductNutritionRow } from "@/types/product";

export type { ProductInfoBlock, ProductNutritionRow };

type Props = {
  /** Main heading — product name from DB */
  productName: string;
  /** Product description from DB — shown under the name when present */
  description?: string | null;
  /** Health benefits from DB — shown when present */
  healthBenefits?: string | null;
  /** Pack weight from DB (e.g. "500g") — shown under Nutritional value */
  weight?: string | number | null;
  /** Dynamic sections from DB (every product can differ) */
  sections?: ProductInfoBlock[] | null;
  /** Dynamic nutrition table from DB */
  nutrition?: ProductNutritionRow[] | null;
};

function cleanText(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function InfoBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-base font-bold text-black sm:text-[17px]">{title}</h3>
      <div className="text-sm leading-relaxed text-[#374151] sm:text-[15px]">
        {children}
      </div>
    </div>
  );
}

export default function ProductInfoSection({
  productName,
  description,
  healthBenefits,
  weight,
  sections,
  nutrition,
}: Props) {
  const weightLabel = weight != null && String(weight).trim()
    ? String(weight).trim()
    : null;
  const cleanedDescription = cleanText(description);
  const cleanedHealthBenefits = cleanText(healthBenefits);
  const blocks = (sections || [])
    .map((block) => ({
      title: cleanText(block.title),
      description: cleanText(block.description),
      links: (block.links || []).filter((l) => l.label?.trim()),
    }))
    .filter((block) => block.title);

  const nutritionRows = (nutrition || [])
    .map((row) => ({
      label: cleanText(row.label),
      value: cleanText(row.value) || "—",
      indented: Boolean(row.indented),
    }))
    .filter((row) => row.label);

  // Nothing to show yet — keep layout only when we have content
  if (
    !productName &&
    !cleanedDescription &&
    !cleanedHealthBenefits &&
    blocks.length === 0 &&
    nutritionRows.length === 0
  ) {
    return null;
  }

  return (
    <section className="mt-8 grid grid-cols-1 gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10 xl:gap-14">
      {/* Left — title, description, health benefits, and sections from DB */}
      <div className="min-w-0 space-y-6 sm:space-y-7">
        {productName ? (
          <h2 className="text-2xl font-bold leading-tight text-black sm:text-[1.75rem]">
            {productName}
          </h2>
        ) : null}

        {cleanedDescription ? (
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#374151] sm:text-[15px]">
            {cleanedDescription}
          </p>
        ) : null}

        {cleanedHealthBenefits ? (
          <InfoBlock title="Health Benefits">
            <p className="whitespace-pre-line">{cleanedHealthBenefits}</p>
          </InfoBlock>
        ) : null}

        {blocks.map((block, index) => (
          <InfoBlock key={`${block.title}-${index}`} title={block.title}>
            {block.links.length > 0 ? (
              <p>
                {block.description ? (
                  <span className="mr-1 whitespace-pre-line">
                    {block.description}
                  </span>
                ) : null}
                {block.links.map((link, linkIndex) => (
                  <span key={`${link.label}-${linkIndex}`}>
                    {linkIndex > 0 || block.description ? (
                      <span className="text-[#374151]">, </span>
                    ) : null}
                    {link.href ? (
                      <Link
                        href={link.href}
                        className="font-medium text-[#C45C26] underline-offset-2 hover:underline"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <span className="font-medium text-[#C45C26]">
                        {link.label}
                      </span>
                    )}
                  </span>
                ))}
              </p>
            ) : block.description ? (
              <p className="whitespace-pre-line">{block.description}</p>
            ) : (
              <p className="text-[#9CA3AF]">—</p>
            )}
          </InfoBlock>
        ))}
      </div>

      {/* Right — Voedingswaarde table from DB */}
      <div className="min-w-0 lg:pt-1">
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
            <h3 className="text-lg font-bold text-black">Nutritional value</h3>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              {weightLabel
                ? `Nutritional value per ${weightLabel}`
                : "Nutritional value"}
            </p>
          </div>

          {nutritionRows.length > 0 ? (
            <div>
              {nutritionRows.map((row, index) => (
                <div
                  key={`${row.label}-${index}`}
                  className={`flex items-center justify-between gap-4 px-5 py-3 text-sm sm:px-6 ${
                    index % 2 === 0 ? "bg-[#F7F3EE]" : "bg-white"
                  }`}
                >
                  <span
                    className={`text-[#1F2937] ${
                      row.indented ? "pl-3 text-[#4B5563]" : "font-medium"
                    }`}
                  >
                    {row.label}
                  </span>
                  <span className="shrink-0 font-semibold text-black">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-8 text-center text-sm text-[#9CA3AF] sm:px-6">
              —
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
