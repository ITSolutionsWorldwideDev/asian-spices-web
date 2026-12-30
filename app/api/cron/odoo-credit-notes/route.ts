import { NextRequest, NextResponse } from "next/server";
import { runTwoHourStoreCreditNoteSync } from "@/core/odoo/syncStoreCreditNotes";

// Allow up to 300s on Vercel for multi-order Odoo sync + Draft Credit Note creation.
export const maxDuration = 300;

// 2-hour scheduled sync + per-store Draft Credit Note generator.
// Triggered automatically by Vercel Cron (every 2 hours) or manually via POST.
async function handleSync(req: NextRequest) {
  try {
    // Optional CRON_SECRET verification when configured in Vercel
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = req.headers.get("authorization");
    if (cronSecret && authHeader && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    let windowHours = 2;
    let windowMinutes: number | undefined;
    let skipOrderSync = false;

    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      if (body?.windowMinutes != null) windowMinutes = Number(body.windowMinutes) || undefined;
      if (body?.windowHours != null) windowHours = Number(body.windowHours) || 2;
      if (body?.skipOrderSync === true) skipOrderSync = true;
    } else {
      const paramMinutes = req.nextUrl.searchParams.get("windowMinutes");
      const paramHours = req.nextUrl.searchParams.get("windowHours");
      if (paramMinutes) windowMinutes = Number(paramMinutes) || undefined;
      if (paramHours) windowHours = Number(paramHours) || 2;
    }

    const result = await runTwoHourStoreCreditNoteSync({ windowHours, windowMinutes, skipOrderSync });
    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error("[2-Hour Store Credit Note Sync Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleSync(req);
}

export async function POST(req: NextRequest) {
  return handleSync(req);
}
