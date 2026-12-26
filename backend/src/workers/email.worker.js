const { Worker } = require('bullmq');
const { EMAIL_QUEUE_NAME } = require('../queues/email.queue');
const { orderQueueConnection } = require('../queues/connection');
const { sendWelcomeEmail } = require('../utils/mail');

let emailWorker;

function startEmailWorker() {
  if (emailWorker) return emailWorker;

  emailWorker = new Worker(
    EMAIL_QUEUE_NAME,
    async (job) => {
      const result = await sendWelcomeEmail(job.data);
      if (!result?.sent) {
        throw new Error('Welcome email was not sent.');
      }
      return result;
    },
    { connection: orderQueueConnection }
  );

  emailWorker.on('failed', (job, error) => {
    console.error('Welcome email job failed and removed:', job?.id, error.message);
  });

  emailWorker.on('completed', (job, result) => {
    console.log('Welcome email sent:', job?.id, result?.via || 'unknown', result?.messageId || '');
  });

  emailWorker.on('ready', () => {
    console.log('Welcome email BullMQ worker is ready');
  });

  return emailWorker;
}

module.exports = { startEmailWorker };
