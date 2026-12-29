const { Worker } = require('bullmq');
const { EMAIL_QUEUE_NAME } = require('../queues/email.queue');
const { orderQueueConnection } = require('../queues/connection');
const { sendWelcomeEmail, sendDeliveryOtpEmail } = require('../utils/mail');

let emailWorker;

function startEmailWorker() {
  if (emailWorker) return emailWorker;

  emailWorker = new Worker(
    EMAIL_QUEUE_NAME,
    async (job) => {
      if (job.name === 'delivery-otp') {
        const result = await sendDeliveryOtpEmail(job.data);
        if (!result?.sent) {
          throw new Error('Delivery code email was not sent.');
        }
        return result;
      }
      const result = await sendWelcomeEmail(job.data);
      if (!result?.sent) {
        throw new Error('Welcome email was not sent.');
      }
      return result;
    },
    { connection: orderQueueConnection }
  );

  emailWorker.on('failed', (job, error) => {
    console.error('Email job failed and removed:', job?.name, job?.id, error.message);
  });

  emailWorker.on('completed', (job, result) => {
    console.log('Email sent:', job?.name, job?.id, result?.via || 'unknown', result?.messageId || '');
  });

  emailWorker.on('ready', () => {
    console.log('Welcome email BullMQ worker is ready');
  });

  return emailWorker;
}

module.exports = { startEmailWorker };
