import { NextRequest, NextResponse } from "next/server";
import { odooExecute } from "@/core/odoo/client";
import { approveAndSendCreditNote } from "@/core/odoo/syncStoreCreditNotes";

// Allow enough time for Odoo posting, PDF download, and SMTP delivery.
export const maxDuration = 60;

/** List Draft Credit Notes in Odoo Dev for review. */
export async function GET() {
  try {
    const drafts = await odooExecute<any[]>(
      "account.move",
      "search_read",
      [[["move_type", "=", "out_refund"], ["state", "=", "draft"]]],
      {
        fields: [
          "id",
          "name",
          "state",
          "partner_id",
          "amount_total",
          "currency_id",
          "invoice_date",
          "x_cn_number",
          "x_payment_date",
          "x_refund_method",
          "x_credit_reason",
          "x_payout_bank_id",
        ],
        order: "id desc",
        limit: 25,
      },
    );

    return NextResponse.json({ success: true, drafts });
  } catch (error: any) {
    console.error("[List Draft Credit Notes Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}

/** Post (approve) a reviewed Draft Credit Note in Odoo and email the PDF to the store. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const creditNoteId = Number(body?.creditNoteId);
    const overrideEmail =
      typeof body?.overrideEmail === "string" ? body.overrideEmail.trim() : undefined;

    if (!creditNoteId || !Number.isFinite(creditNoteId)) {
      return NextResponse.json(
        { success: false, error: "Valid numeric creditNoteId is required" },
        { status: 400 },
      );
    }

    const result = await approveAndSendCreditNote({
      creditNoteId,
      overrideEmail,
      downloadBaseUrl: req.nextUrl.origin,
    });
    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error("[Approve & Send Credit Note Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
