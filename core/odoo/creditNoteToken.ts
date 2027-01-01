import crypto from "node:crypto";

function getTokenSecret(): string {
  return (
    process.env.CRON_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.ODOO_API_KEY ||
    "asian-spices-credit-note-pdf-secret"
  ).trim();
}

/** Sign a Credit Note ID so partners can download their approved PDF without Odoo credentials. */
export function createCreditNotePdfToken(creditNoteId: number): string {
  return crypto
    .createHmac("sha256", getTokenSecret())
    .update(`cn-pdf:${creditNoteId}`)
    .digest("hex")
    .slice(0, 32);
}

/** Constant-time verification of a Credit Note PDF download token. */
export function verifyCreditNotePdfToken(
  creditNoteId: number,
  token: string | null,
): boolean {
  if (!token) return false;
  const expected = Buffer.from(createCreditNotePdfToken(creditNoteId));
  const provided = Buffer.from(token.trim());
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}
