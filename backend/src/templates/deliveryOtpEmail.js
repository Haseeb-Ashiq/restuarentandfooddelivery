function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function deliveryOtpEmailHtml({ name, orderNumber, otp, orderUrl, logoUrl }) {
  const guestName = escapeHtml(name || 'Guest');
  const safeOrder = escapeHtml(orderNumber || '');
  const safeOtp = escapeHtml(otp || '');
  const safeOrderUrl = escapeHtml(orderUrl || '');
  const safeLogoUrl = escapeHtml(logoUrl || '');

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Delivery code · Rue & Ember</title>
  </head>
  <body style="margin:0;padding:0;background:#1c1410;font-family:Arial,Helvetica,sans-serif;color:#1c1410;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#1c1410;padding:36px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fffaf4;border-radius:24px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 8px;text-align:center;">
                ${safeLogoUrl ? `<img src="${safeLogoUrl}" alt="Rue & Ember" width="56" height="56" style="display:block;margin:0 auto 12px;" />` : ''}
                <p style="margin:0;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#c4512c;">Rue & Ember</p>
                <h1 style="margin:12px 0 0;font-size:28px;font-weight:500;">Your delivery code</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 28px;color:#6d5e52;font-size:16px;line-height:1.6;">
                <p style="margin:0 0 16px;">Hello ${guestName},</p>
                <p style="margin:0 0 16px;">Your rider has marked order ${safeOrder} as delivered. Give this code to the delivery boy so the ticket can be completed.</p>
                <p style="margin:24px 0;text-align:center;font-size:36px;letter-spacing:0.28em;color:#1c1410;font-weight:700;">${safeOtp}</p>
                ${safeOrderUrl ? `<p style="margin:0;text-align:center;"><a href="${safeOrderUrl}" style="color:#c4512c;">Open your order</a></p>` : ''}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function deliveryOtpEmailText({ name, orderNumber, otp, orderUrl }) {
  return [
    `Hello ${name || 'Guest'},`,
    '',
    `Your rider has marked order ${orderNumber || ''} as delivered.`,
    `Give this code to the delivery boy: ${otp}`,
    orderUrl ? `Open your order: ${orderUrl}` : '',
    '',
    'If you did not place this order, contact the restaurant.',
  ].filter(Boolean).join('\n');
}

module.exports = { deliveryOtpEmailHtml, deliveryOtpEmailText };
