import { NextResponse } from "next/server";
import { getCategoryWithSubcategories } from "@/lib/dbactions/categories";
import { getBrands, getCategories } from "@/lib/dbactions/products";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // View All (/products) sidebar — same getCategories + getBrands("all") as SSR used
  if (slug === "all") {
    const [categories, brands] = await Promise.all([
      getCategories({}),
      getBrands("all", {}),
    ]);

    return NextResponse.json({
      category: { slug: "all" },
      subcategories: [],
      categories,
      brands,
    });
  }

  const result = await getCategoryWithSubcategories(slug);

  if (result.error) {
    return NextResponse.json({ error: result.error });
  }

  // Same getBrands call the category page used in SSR — unfiltered sidebar list
  const brands = await getBrands(slug, {});

  return NextResponse.json({
    ...result,
    brands,
  });
}
