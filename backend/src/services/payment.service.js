const orderModels = require('../models/order.models');
const settingsModels = require('../models/settings.models');
const { stripeClient, stripePublishableKey } = require('../utils/stripe');

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function moneyAmount(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

async function housePaymentSettings() {
  const doc = await settingsModels.findOne({ key: 'house' }).exec();
  const gst = Number.isFinite(doc?.gst) ? doc.gst : 0;
  const currency = ['USD', 'PKR', 'SAR'].includes(doc?.currency) ? doc.currency : 'USD';
  return { gst, currency };
}

async function quoteItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    fail('Add at least one dish before placing the order.', 400);
  }
  const { priceOrderItems } = require('./order.service');
  const pricedItems = await priceOrderItems(items);
  const subtotal = moneyAmount(pricedItems.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0));
  const { gst, currency } = await housePaymentSettings();
  const gstAmount = moneyAmount(subtotal * gst / 100);
  const total = moneyAmount(subtotal + gstAmount);
  if (total <= 0) fail('Add at least one dish before placing the order.', 400);
  return {
    pricedItems,
    subtotal,
    gst,
    gstAmount,
    total,
    currency,
    amount: Math.round(total * 100),
  };
}

async function createPaymentIntent({ items, customerId, staffId }) {
  const quote = await quoteItems(items);
  const intent = await stripeClient().paymentIntents.create({
    amount: quote.amount,
    currency: quote.currency.toLowerCase(),
    automatic_payment_methods: { enabled: true },
    metadata: {
      customerId: customerId ? String(customerId) : '',
      staffId: staffId ? String(staffId) : '',
      subtotal: String(quote.subtotal),
      total: String(quote.total),
    },
  });
  return {
    clientSecret: intent.client_secret,
    paymentIntentId: intent.id,
    publishableKey: stripePublishableKey(),
    amount: quote.total,
    currency: quote.currency,
  };
}

async function assertPaidIntent({ paymentIntentId, items }) {
  if (!paymentIntentId || typeof paymentIntentId !== 'string') {
    fail('Complete the card payment before placing the order.', 400);
  }
  const existing = await orderModels.findOne({ stripePaymentIntentId: paymentIntentId }).select('_id').exec();
  if (existing) fail('This card payment was already used for an order.', 400);
  const quote = await quoteItems(items);
  const intent = await stripeClient().paymentIntents.retrieve(paymentIntentId);
  if (intent.status !== 'succeeded') {
    fail('Complete the card payment before placing the order.', 400);
  }
  if (intent.amount !== quote.amount || intent.currency !== quote.currency.toLowerCase()) {
    fail('The card payment amount does not match this order.', 400);
  }
  return intent;
}

module.exports = {
  quoteItems,
  createPaymentIntent,
  assertPaidIntent,
};
