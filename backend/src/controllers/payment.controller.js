const { createPaymentIntent } = require('../services/payment.service');
const { stripePublishableKey } = require('../utils/stripe');
const { assertDeliveryOpen } = require('../utils/hours');

const getPaymentConfig = async (req, res) => {
  try {
    const publishableKey = stripePublishableKey();
    if (!publishableKey) {
      return res.status(500).json({ message: 'Card payment is not configured.' });
    }
    return res.status(200).json({ data: { publishableKey } });
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
};

const createIntent = async (req, res) => {
  try {
    if (req.body?.orderType === 'delivery' || !req.body?.orderType) await assertDeliveryOpen();
    const payment = await createPaymentIntent({
      items: req.body?.items,
      customerId: req._customer?._id,
      staffId: req._staff?._id,
    });
    return res.status(200).json({ data: payment });
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
};

module.exports = { getPaymentConfig, createIntent };
