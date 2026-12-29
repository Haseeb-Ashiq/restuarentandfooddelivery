const path = require('path');
const { BrevoClient } = require('@getbrevo/brevo');
const { welcomeEmailHtml, welcomeEmailText } = require('../templates/welcomeEmail');
const { deliveryOtpEmailHtml, deliveryOtpEmailText } = require('../templates/deliveryOtpEmail');

require('dotenv').config({ path: path.join(__dirname, '../../.env') });

function mailConfigured() {
  return Boolean(process.env.BREVO_API_KEY);
}

function createBrevoClient() {
  return new BrevoClient({ apiKey: process.env.BREVO_API_KEY });
}

async function resolveSender(brevo) {
  const senderList = await brevo.senders.getSenders();
  const senders = senderList?.senders || [];
  const active = senders.find((sender) => sender.active) || senders[0];
  if (active?.email) {
    return { name: active.name || 'Rue & Ember', email: active.email };
  }

  const account = await brevo.account.getAccount();
  if (!account?.email) {
    throw new Error('Brevo has no verified sender for this API key.');
  }
  return { name: 'Rue & Ember', email: account.email };
}

async function sendWelcomeEmail(customer) {
  if (!customer?.email) {
    throw new Error('Welcome email needs a customer email.');
  }
  if (!mailConfigured()) {
    throw new Error('BREVO_API_KEY is not configured.');
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://127.0.0.1:5173';
  const menuUrl = `${frontendUrl}/menu`;
  const accountUrl = `${frontendUrl}/guest`;
  const logoUrl = `${frontendUrl}/logo-mark.png`;
  const brevo = createBrevoClient();
  const sender = await resolveSender(brevo);

  const result = await brevo.transactionalEmails.sendTransacEmail({
    sender,
    to: [{ email: customer.email, name: customer.name || 'Guest' }],
    subject: `Registration confirmed · ${customer.name || 'Guest'}`,
    htmlContent: welcomeEmailHtml({ name: customer.name, menuUrl, accountUrl, logoUrl }),
    textContent: welcomeEmailText({ name: customer.name, menuUrl, accountUrl }),
  });

  return { sent: true, via: 'brevo-sdk', messageId: result?.messageId || null };
}

async function sendDeliveryOtpEmail(payload) {
  if (!payload?.email) {
    throw new Error('Delivery code email needs a customer email.');
  }
  if (!payload?.otp) {
    throw new Error('Delivery code email needs a code.');
  }
  if (!mailConfigured()) {
    throw new Error('BREVO_API_KEY is not configured.');
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://127.0.0.1:5173';
  const orderUrl = payload.orderId ? `${frontendUrl}/guest/orders/${payload.orderId}` : `${frontendUrl}/guest/orders`;
  const logoUrl = `${frontendUrl}/logo-mark.png`;
  const brevo = createBrevoClient();
  const sender = await resolveSender(brevo);

  const result = await brevo.transactionalEmails.sendTransacEmail({
    sender,
    to: [{ email: payload.email, name: payload.name || 'Guest' }],
    subject: `Delivery code · ${payload.orderNumber || 'Rue & Ember'}`,
    htmlContent: deliveryOtpEmailHtml({
      name: payload.name,
      orderNumber: payload.orderNumber,
      otp: payload.otp,
      orderUrl,
      logoUrl,
    }),
    textContent: deliveryOtpEmailText({
      name: payload.name,
      orderNumber: payload.orderNumber,
      otp: payload.otp,
      orderUrl,
    }),
  });

  return { sent: true, via: 'brevo-sdk', messageId: result?.messageId || null };
}

module.exports = { sendWelcomeEmail, sendDeliveryOtpEmail, mailConfigured };
