const express = require('express');
const { paymentAuthMiddleware } = require('../middlewares/payment.auth.middleware');
const { getPaymentConfig, createIntent } = require('../controllers/payment.controller');

const paymentRouter = express.Router();
paymentRouter.get('/config', getPaymentConfig);
paymentRouter.post('/create-intent', paymentAuthMiddleware, createIntent);

module.exports = paymentRouter;
