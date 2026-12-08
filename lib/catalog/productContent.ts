// lib/catalog/productContent.ts
// Safe readers for store_products.info_sections + nutrition (JSONB).
// They never throw: bad JSON / wrong shape → [], bad entries are skipped.

import { z } from "zod";
import type { ProductInfoBlock, ProductNutritionRow } from "@/types/product";

// Accept numbers / null too, and always return trimmed text
const text = z.preprocess(
  (value) => (value === null || value === undefined ? "" : String(value)),
  z.string().trim(),
);

// Only site paths ("/rice") or http(s) URLs are real links — anything else (e.g. "javascript:") is dropped
function safeHref(href: string): string | undefined {
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (/^https?:\/\//i.test(href)) return href;
  return undefined;
}

const linkSchema = z.object({
  label: text,
  href: text.transform(safeHref),
});

const infoBlockSchema = z.object({
  title: text,
  description: text,
  links: z.preprocess(
    (value) => (Array.isArray(value) ? value : []),
    z.array(z.unknown()),
  ),
});

const nutritionRowSchema = z.object({
  label: text,
  value: text,
  indented: z.preprocess((value) => value === true || value === "true", z.boolean()),
});

/** DB value (array, JSON text, null, or junk) → plain array */
function toArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function parseInfoSections(raw: unknown): ProductInfoBlock[] {
  const blocks: ProductInfoBlock[] = [];
  for (const entry of toArray(raw)) {
    const block = infoBlockSchema.safeParse(entry);
    if (!block.success || !block.data.title) continue;

    // Check each link on its own so one bad link does not hide the whole block
    const links: { label: string; href?: string }[] = [];
    for (const rawLink of block.data.links) {
      const link = linkSchema.safeParse(rawLink);
      if (link.success && link.data.label) links.push(link.data);
    }

    blocks.push({
      title: block.data.title,
      description: block.data.description,
      links,
    });
  }
  return blocks;
}

export function parseNutrition(raw: unknown): ProductNutritionRow[] {
  const rows: ProductNutritionRow[] = [];
  for (const entry of toArray(raw)) {
    const row = nutritionRowSchema.safeParse(entry);
    if (row.success && row.data.label) rows.push(row.data);
  }
  return rows;
}
