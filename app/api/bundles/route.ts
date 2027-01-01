import { NextResponse } from "next/server";
import { loadHomeBundleDeals } from "@/lib/commerce/home-bundles";

export async function GET(req: Request) {
  const country =
    new URL(req.url).searchParams.get("country")?.trim().toUpperCase() || "NL";

  try {
    const deals = await loadHomeBundleDeals(country);
    return NextResponse.json(deals);
  } catch (error) {
    console.error("[Bundles]", error);
    return NextResponse.json([]);
  }
}
