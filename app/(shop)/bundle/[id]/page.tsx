import { notFound } from "next/navigation";
import BundleDetail from "@/components/features/bundles/BundleDetail";
import { loadHomeBundleDeal } from "@/lib/commerce/home-bundles";
import { getTaxRules } from "@/lib/dbactions/tax-rules";
import { resolveCountry } from "@/lib/commerce/country";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ country?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const country = await resolveCountry(query.country);
  const deal = await loadHomeBundleDeal(id, country);
  if (!deal) return { title: "Bundle not found" };
  return {
    title: `${deal.name} | AsianSpices.online`,
    description: `Buy ${deal.products.map((product) => product.name).join(", ")} together.`,
  };
}

export default async function BundlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ country?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const country = await resolveCountry(query.country);
  const [deal, initialTaxRules] = await Promise.all([
    loadHomeBundleDeal(id, country),
    getTaxRules(country),
  ]);

  if (!deal) notFound();

  return (
    <BundleDetail
      deal={JSON.parse(JSON.stringify(deal))}
      initialTaxRules={JSON.parse(JSON.stringify(initialTaxRules))}
    />
  );
}
