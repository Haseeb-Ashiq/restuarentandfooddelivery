const { Queue } = require('bullmq');
const { orderQueueConnection } = require('./connection');

const EMAIL_QUEUE_NAME = 'welcome-emails';

const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: orderQueueConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 500 },
    removeOnComplete: true,
    removeOnFail: true,
  },
});

async function enqueueWelcomeEmail(customer) {
  if (!customer?.email) return null;
  return emailQueue.add('welcome', {
    name: customer.name,
    email: customer.email,
  });
}

async function enqueueDeliveryOtpEmail(payload) {
  if (!payload?.email || !payload?.otp) return null;
  return emailQueue.add('delivery-otp', {
    name: payload.name,
    email: payload.email,
    orderNumber: payload.orderNumber,
    orderId: payload.orderId,
    otp: payload.otp,
  });
}

module.exports = {
  EMAIL_QUEUE_NAME,
  emailQueue,
  enqueueWelcomeEmail,
  enqueueDeliveryOtpEmail,
};
