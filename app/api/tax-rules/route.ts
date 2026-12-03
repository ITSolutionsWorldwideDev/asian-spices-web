// app/api/tax-rules/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getTaxRules } from "@/lib/dbactions/tax-rules";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const countryCode = searchParams.get("country_code")?.toUpperCase() || "NL";

    // 🌟 Retrieve all active platform rules for the country
    const rules = await getTaxRules(countryCode);

    return NextResponse.json({ rules });
  } catch (err) {
    console.error("Tax Fetch Exception Route Handlers:", err);
    return NextResponse.json({ rules: [] }, { status: 500 });
  }
}

