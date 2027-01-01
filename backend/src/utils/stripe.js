const Stripe = require('stripe');

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    const error = new Error('Card payment is not configured.');
    error.status = 500;
    throw error;
  }
  return new Stripe(key);
}

function stripePublishableKey() {
  return process.env.STRIPE_PUBLISHABLE_KEY || '';
}

module.exports = { stripeClient, stripePublishableKey };
