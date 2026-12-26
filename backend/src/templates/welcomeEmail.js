function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function welcomeEmailHtml({ name, menuUrl, accountUrl, logoUrl }) {
  const guestName = escapeHtml(name || 'Guest');
  const safeMenuUrl = escapeHtml(menuUrl);
  const safeAccountUrl = escapeHtml(accountUrl || menuUrl);
  const safeLogoUrl = escapeHtml(logoUrl || '');

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Registration confirmed · Rue & Ember</title>
    <style>
      @media only screen and (max-width: 620px) {
        .email-pad { padding-left: 20px !important; padding-right: 20px !important; }
        .email-title { font-size: 28px !important; }
        .stack-col { display: block !important; width: 100% !important; padding: 0 0 10px !important; }
        .btn-cell { display: block !important; width: 100% !important; }
        .btn-gap { display: block !important; width: 100% !important; height: 10px !important; font-size: 0 !important; line-height: 0 !important; }
        .btn-link { display: block !important; text-align: center !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#1c1410;font-family:Arial,Helvetica,sans-serif;color:#1c1410;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#1c1410;padding:36px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;">
            <tr>
              <td align="center" style="padding:0 0 18px;">
                <p style="margin:0;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#e7c27a;">Rue & Ember</p>
              </td>
            </tr>
            <tr>
              <td style="background:#fffaf4;border-radius:28px;overflow:hidden;border:1px solid #3a2e26;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td class="email-pad" style="background:#241812;padding:36px 36px 28px;text-align:center;">
                      ${safeLogoUrl ? `<img src="${safeLogoUrl}" width="64" height="64" alt="" style="display:block;border:0;margin:0 auto;" />` : ''}
                      <p style="margin:18px 0 8px;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#e7c27a;">Registration confirmed</p>
                      <h1 class="email-title" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;color:#fffaf4;">Your account is ready</h1>
                      <p style="margin:12px 0 0;font-size:16px;line-height:1.6;color:#d7c3a6;">Welcome, ${guestName}. The house has saved your guest profile.</p>
                    </td>
                  </tr>
                  <tr>
                    <td class="email-pad" style="padding:32px 36px 8px;">
                      <p style="margin:0;font-size:15px;line-height:1.75;color:#3a2e26;">
                        You can now order online, keep a delivery address on file, follow each ticket as it moves through the kitchen, and write to the floor from your dashboard.
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:22px 28px 8px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        <tr>
                          <td class="stack-col" width="33%" valign="top" style="padding:8px;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f0e6;border-radius:18px;">
                              <tr>
                                <td style="padding:18px 16px;">
                                  <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#c4512c;">01</p>
                                  <p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:18px;color:#1c1410;">Menu</p>
                                  <p style="margin:0;font-size:13px;line-height:1.55;color:#6d5e52;">Browse tonight’s dishes and fill your cart.</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                          <td class="stack-col" width="33%" valign="top" style="padding:8px;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f0e6;border-radius:18px;">
                              <tr>
                                <td style="padding:18px 16px;">
                                  <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#c4512c;">02</p>
                                  <p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:18px;color:#1c1410;">Order</p>
                                  <p style="margin:0;font-size:13px;line-height:1.55;color:#6d5e52;">Place pickup or delivery with your new profile.</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                          <td class="stack-col" width="33%" valign="top" style="padding:8px;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f0e6;border-radius:18px;">
                              <tr>
                                <td style="padding:18px 16px;">
                                  <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#c4512c;">03</p>
                                  <p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:18px;color:#1c1410;">Follow</p>
                                  <p style="margin:0;font-size:13px;line-height:1.55;color:#6d5e52;">Track the ticket and message the house.</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td class="email-pad" align="center" style="padding:24px 36px 10px;">
                      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto;">
                        <tr>
                          <td class="btn-cell" style="background:#c4512c;border-radius:999px;">
                            <a class="btn-link" href="${safeAccountUrl}" style="display:inline-block;padding:13px 24px;font-size:14px;color:#ffffff;text-decoration:none;">Open your dashboard</a>
                          </td>
                          <td class="btn-gap" width="12"></td>
                          <td class="btn-cell" style="border:1px solid #c4512c;border-radius:999px;">
                            <a class="btn-link" href="${safeMenuUrl}" style="display:inline-block;padding:12px 22px;font-size:14px;color:#c4512c;text-decoration:none;">View the menu</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td class="email-pad" style="padding:18px 36px 30px;">
                      <p style="margin:0;font-size:13px;line-height:1.65;color:#6d5e52;text-align:center;">
                        If you did not create this account, ignore this email. No further action is needed.
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 36px;background:#f4efe6;border-top:1px solid #eadfce;text-align:center;">
                      <p style="margin:0;font-size:12px;letter-spacing:0.08em;color:#6d5e52;">Rue & Ember · supper from five</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function welcomeEmailText({ name, menuUrl, accountUrl }) {
  return [
    `Hello ${name || 'Guest'},`,
    '',
    'Your Rue & Ember registration is confirmed. Your guest account is ready.',
    `Open your dashboard: ${accountUrl || menuUrl}`,
    `View the menu: ${menuUrl}`,
    '',
    'If you did not create this account, ignore this email.',
  ].join('\n');
}

module.exports = { welcomeEmailHtml, welcomeEmailText };
