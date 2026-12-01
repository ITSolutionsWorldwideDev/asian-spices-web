import { NextResponse } from "next/server";
import { getCurrencies } from "@/lib/dbactions/currencies";

export async function GET() {
  try {
    // Same Redis-backed list used by root layout SSR
    const rows = await getCurrencies();
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch currencies" },
      { status: 500 },
    );
  }
}
