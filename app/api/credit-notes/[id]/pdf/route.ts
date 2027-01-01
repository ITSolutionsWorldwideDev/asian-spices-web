import { NextRequest, NextResponse } from "next/server";
import { odooExecute } from "@/core/odoo/client";
import { verifyCreditNotePdfToken } from "@/core/odoo/creditNoteToken";

export const maxDuration = 60;

/**
 * Signed download endpoint linked inside approved Partner Credit Note emails.
 * Authenticates to Odoo Dev/Prod server-side and streams the official PDF.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const creditNoteId = Number(id);
    const token = req.nextUrl.searchParams.get("token");

    if (!creditNoteId || !Number.isFinite(creditNoteId)) {
      return NextResponse.json({ error: "Invalid credit note ID" }, { status: 400 });
    }

    if (!verifyCreditNotePdfToken(creditNoteId, token)) {
      return NextResponse.json({ error: "Invalid or expired download token" }, { status: 403 });
    }

    const webPassword = process.env.ODOO_WEB_PASSWORD || process.env.ODOO_PASSWORD;
    const odooUrl = process.env.ODOO_URL;
    const odooDb = process.env.ODOO_DB;
    const odooUser = process.env.ODOO_USERNAME;

    if (!webPassword || !odooUrl || !odooDb || !odooUser) {
      return NextResponse.json(
        { error: "Odoo web credentials are not configured" },
        { status: 500 },
      );
    }

    const moves = await odooExecute<
      Array<{ x_cn_number?: string | false; name?: string | false }>
    >("account.move", "read", [[creditNoteId]], {
      fields: ["x_cn_number", "name"],
    });
    const cnLabel = String(
      moves?.[0]?.x_cn_number || moves?.[0]?.name || `CN-${creditNoteId}`,
    ).replace(/[^a-zA-Z0-9._-]/g, "_");

    const authRes = await fetch(`${odooUrl}/web/session/authenticate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        params: { db: odooDb, login: odooUser, password: webPassword },
      }),
    });
    const cookie = authRes.headers.get("set-cookie")?.split(";")[0];
    if (!cookie) {
      return NextResponse.json({ error: "Odoo session login failed" }, { status: 502 });
    }

    const pdfRes = await fetch(
      `${odooUrl}/report/pdf/asian_spices_credit_note.report_credit_note_document/${creditNoteId}`,
      { headers: { Cookie: cookie } },
    );
    if (!pdfRes.ok) {
      return NextResponse.json(
        { error: `Failed to fetch PDF (${pdfRes.status})` },
        { status: 502 },
      );
    }

    const pdfBuffer = Buffer.from(await pdfRes.arrayBuffer());
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${cnLabel}.pdf"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error: any) {
    console.error("[Credit Note PDF Download Error]:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to download PDF" },
      { status: 500 },
    );
  }
}
