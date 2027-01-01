import {
  ASIAN_SPICES_LOGO_BASE64,
  DEFAULT_LOGO_SRC,
  escapeHtml,
  renderEmailSocialFooter,
} from '../shared';

export interface CreditNoteEmailData {
  partnerName?: string;
  periodStart?: string;
  periodEnd?: string;
  totalAmountEur?: string;
  cnNumber?: string;
  cnDate?: string;
  paymentDate?: string;
  refundMethod?: string;
  payoutAccountHolder?: string;
  payoutIban?: string;
  pdfDownloadUrl?: string;
  logoUrl?: string;
  tiktokIconUrl?: string;
  instagramIconUrl?: string;
  facebookIconUrl?: string;
  youtubeIconUrl?: string;
}

/**
 * Generate Partner Store Credit Note Approval HTML Email in Dutch.
 * Matches the Asian Spices Finance layout and includes a PDF download link.
 */
export function generateCreditNoteEmailHtml(data: CreditNoteEmailData = {}): string {
  const partnerName = escapeHtml(data.partnerName?.trim() || '{{Partner_Name}}');
  const periodStart = escapeHtml(data.periodStart?.trim() || '{{Period_Start}}');
  const periodEnd = escapeHtml(data.periodEnd?.trim() || '{{Period_End}}');
  const totalAmountEur = escapeHtml(data.totalAmountEur?.trim() || '{{TOTAL_AMOUNT_EUR}}');
  const cnNumber = escapeHtml(data.cnNumber?.trim() || '{{CN_NUMBER}}');
  const cnDate = escapeHtml(data.cnDate?.trim() || '{{CN_DATE}}');
  const paymentDate = escapeHtml(data.paymentDate?.trim() || '{{PAYMENT_DATE}}');
  const refundMethod = escapeHtml(data.refundMethod?.trim() || 'BANK');
  const payoutAccountHolder = escapeHtml(data.payoutAccountHolder?.trim() || partnerName);
  const payoutIban = escapeHtml(data.payoutIban?.trim() || '{{PAYOUT_IBAN}}');
  const pdfDownloadUrl = data.pdfDownloadUrl?.trim() || '#';

  const logoSrc = data.logoUrl || DEFAULT_LOGO_SRC || ASIAN_SPICES_LOGO_BASE64;
  const periodSentence =
    periodStart === periodEnd
      ? `op <strong>${periodStart}</strong>`
      : `van <strong>${periodStart}</strong> t/m <strong>${periodEnd}</strong>`;

  const socialFooterHtml = renderEmailSocialFooter({
    logoUrl: data.logoUrl,
    tiktokIconUrl: data.tiktokIconUrl,
    instagramIconUrl: data.instagramIconUrl,
    facebookIconUrl: data.facebookIconUrl,
    youtubeIconUrl: data.youtubeIconUrl,
  });

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="nl">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>Creditnota ${cnNumber} - Asian Spices Finance</title>
  <!--[if gte mso 9]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table { border-collapse: collapse !important; mso-table-lspace: 0pt; mso-table-rspace: 0pt; border: 0; }
    td, tr { border: 0; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    body {
      margin: 0;
      padding: 0;
      width: 100% !important;
      min-width: 100%;
      background-color: #f1f2f5;
      font-family: 'Plus Jakarta Sans', Arial, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif;
      color: #27272a;
    }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; border-radius: 0px !important; }
      .mobile-padding { padding-left: 18px !important; padding-right: 18px !important; }
      .mobile-stack { display: block !important; width: 100% !important; text-align: left !important; }
      .mobile-amount { text-align: left !important; padding-top: 6px !important; }
    }
  </style>
</head>
<body bgcolor="#f1f2f5" style="margin: 0; padding: 0; background-color: #f1f2f5; -webkit-font-smoothing: antialiased; word-break: break-word;">
  <div style="display: none; font-size: 1px; color: #f1f2f5; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden;">
    Uw creditnota ${cnNumber} van &euro; ${totalAmountEur} EUR is goedgekeurd en staat klaar om te downloaden.
  </div>

  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f1f2f5" style="background-color: #f1f2f5; width: 100%; margin: 0; padding: 24px 0 32px 0;">
    <tr>
      <td align="center" valign="top" style="padding: 0 10px;">
        <!--[if (gte mso 9)|(IE)]>
        <table role="presentation" width="620" align="center" cellpadding="0" cellspacing="0" border="0" style="width: 620px;">
          <tr>
            <td width="620" align="center" valign="top">
        <![endif]-->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" align="center" bgcolor="#ffffff" style="max-width: 620px; width: 100%; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.06);" class="email-container">

          <!-- 1. Top Header Bar -->
          <tr>
            <td style="padding: 20px 34px; border-bottom: 1px solid #e4ece4; background-color: #ffffff;" class="mobile-padding">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="left" valign="middle">
                    <img src="${logoSrc}" alt="Asian Spices" width="68" height="68" style="display: block; border: 0; width: 68px; height: 68px; max-width: 68px;" />
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; background-color: #ebf5ee; border: 1px solid #c5dfc9; border-radius: 999px; padding: 7px 16px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #1f5135; text-transform: uppercase;">
                      ASIAN SPICES FINANCE
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 2. Hero Banner -->
          <tr>
            <td style="padding: 30px 34px 32px 34px; background-color: #f4f8f4; border-bottom: 1px solid #e4ece4;" class="mobile-padding">
              <div style="margin-bottom: 14px;">
                <span style="display: inline-block; background-color: #e1f0e4; border: 1px solid #b7d9be; border-radius: 999px; padding: 4px 12px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; color: #1f5135; text-transform: uppercase;">
                  GOEDGEKEURD
                </span>
              </div>
              <h1 style="margin: 0 0 14px 0; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 36px; font-weight: 400; line-height: 1.15; color: #18281e;">
                Creditnota
              </h1>
              <p style="margin: 0 0 8px 0; font-size: 15px; font-weight: 700; color: #18281e;">
                Beste ${partnerName},
              </p>
              <p style="margin: 0; font-size: 14.5px; line-height: 1.6; color: #3f4a43;">
                Wij hebben uw creditnota voor bestellingen geplaatst ${periodSentence} goedgekeurd. De offici&euml;le gespecificeerde creditnota kunt u hieronder direct als PDF downloaden.
              </p>
            </td>
          </tr>

          <!-- 3. Payout Summary Section -->
          <tr>
            <td style="padding: 28px 34px 26px 34px; background-color: #ffffff;" class="mobile-padding">
              <h2 style="margin: 0 0 16px 0; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 25px; font-weight: 400; color: #18281e;">
                Overzicht uitbetaling
              </h2>

              <!-- Summary Table Box -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border: 1px solid #d7e3d8; border-radius: 12px; overflow: hidden; margin-bottom: 18px;">
                <tr>
                  <td colspan="2" style="background-color: #e4f1e6; padding: 14px 18px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td align="left" valign="middle" class="mobile-stack" style="font-size: 11.5px; font-weight: 700; letter-spacing: 0.06em; color: #1f5135; text-transform: uppercase;">
                          TOTAAL UIT TE BETALEN BEDRAG
                        </td>
                        <td align="right" valign="middle" class="mobile-stack mobile-amount" style="font-size: 22px; font-weight: 800; color: #1b5e3a; white-space: nowrap;">
                          &euro; ${totalAmountEur} EUR
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; color: #525d56;">Partnerwinkel</td>
                  <td align="right" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; font-weight: 700; color: #18281e;">${partnerName}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; color: #525d56;">Creditnotanummer</td>
                  <td align="right" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; font-weight: 700; color: #18281e;">${cnNumber}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; color: #525d56;">Creditnotadatum</td>
                  <td align="right" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; font-weight: 700; color: #18281e;">${cnDate}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; color: #525d56;">Geplande betaaldatum</td>
                  <td align="right" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; font-weight: 700; color: #18281e;">${paymentDate}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; color: #525d56;">Uitbetalingsmethode</td>
                  <td align="right" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; font-weight: 700; color: #18281e;">${refundMethod}</td>
                </tr>
                <tr>
                  <td valign="top" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; color: #525d56;">Uitbetalingsrekening</td>
                  <td align="right" valign="top" style="padding: 12px 18px; border-top: 1px solid #e7eee8; font-size: 13.5px; font-weight: 700; color: #18281e; line-height: 1.5;">
                    ${payoutAccountHolder}<br />
                    <span style="font-weight: 700;">${payoutIban}</span>
                  </td>
                </tr>
              </table>

              <!-- Cream PDF Download Link Box -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8f5ef; border: 1px solid #e8dfd1; border-radius: 12px; margin-bottom: 22px;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td width="48" valign="top" style="padding-right: 12px;">
                          <span style="display: inline-block; background-color: #fbead9; color: #c75d16; font-size: 11px; font-weight: 800; padding: 6px 8px; border-radius: 6px;">
                            PDF
                          </span>
                        </td>
                        <td valign="top">
                          <div style="font-size: 14px; font-weight: 700; color: #18281e; margin-bottom: 4px;">
                            Creditnota ${cnNumber}.pdf
                          </div>
                          <div style="font-size: 13px; line-height: 1.5; color: #525d56; margin-bottom: 10px;">
                            Via de downloadlink hieronder vindt u een overzicht van alle bestellingen, gewichten, bestemmingen en btw-tarieven (9% en 21%).
                          </div>
                          <a href="${pdfDownloadUrl}" target="_blank" style="display: inline-block; background-color: #1f5135; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 700; padding: 9px 16px; border-radius: 8px;">
                            Download Creditnota PDF
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Finance Contact Block -->
              <div style="font-size: 14.5px; font-weight: 700; color: #18281e; margin-bottom: 6px;">
                Vragen over uw uitbetaling?
              </div>
              <p style="margin: 0 0 6px 0; font-size: 13.5px; line-height: 1.55; color: #3f4a43;">
                Voor vragen over uitbetalingen kunt u mailen naar <a href="mailto:finance@asianspices.online" style="color: #1f5135; text-decoration: underline; font-weight: 600;">finance@asianspices.online</a>.
              </p>
              <p style="margin: 0; font-size: 13.5px; line-height: 1.55; color: #3f4a43;">
                Om een afwijking te melden: <a href="mailto:admin@asianspices.online" style="color: #1f5135; text-decoration: underline; font-weight: 600;">admin@asianspices.online</a> &nbsp;|&nbsp; <a href="tel:+31644844844" style="color: #1f5135; text-decoration: underline; font-weight: 600;">0644844844</a>
              </p>
            </td>
          </tr>

          <!-- 4. Company Legal Footer Bar -->
          <tr>
            <td style="padding: 18px 34px; background-color: #fafcfa; border-top: 1px solid #e4ece4; border-bottom: 1px solid #e4ece4;" class="mobile-padding">
              <div style="font-size: 13px; font-weight: 700; color: #18281e; margin-bottom: 4px;">
                Asian Spices Online B.V.
              </div>
              <div style="font-size: 12.5px; color: #525d56; line-height: 1.55;">
                Slakkenveen 341, 3205 GK Spijkenisse, Nederland<br />
                BTW: NL869440317B01 &nbsp;|&nbsp; KvK: 42041922 &nbsp;|&nbsp; <a href="https://asianspices.online" target="_blank" style="color: #1f5135; text-decoration: underline;">https://asianspices.online</a>
              </div>
            </td>
          </tr>

          <!-- 5. Shared Social Footer -->
          <tr>
            <td style="padding-top: 24px; background-color: #ffffff;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                ${socialFooterHtml}
              </table>
            </td>
          </tr>

        </table>
        <!--[if (gte mso 9)|(IE)]>
            </td>
          </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}
