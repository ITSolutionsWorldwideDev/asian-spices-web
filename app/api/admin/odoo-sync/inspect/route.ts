import { NextResponse } from "next/server";
import { inspectOdooCreditNoteSetup } from "@/core/odoo/inspectCreditNoteSetup";

/** Read-only check of Odoo Dev custom fields, Credit Note cron, and Dev DB orders. */
export async function GET() {
  try {
    const report = await inspectOdooCreditNoteSetup();
    return NextResponse.json({ success: true, report });
  } catch (error: any) {
    console.error("[Odoo Inspect Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
