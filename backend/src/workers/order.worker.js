const { Worker } = require('bullmq');
const { ORDER_QUEUE_NAME, moveOrderJobToDeadLetter } = require('../queues/order.queue');
const { orderQueueConnection } = require('../queues/connection');
const { createOrder, updateOrderStatus, deleteOrder } = require('../services/order.service');

let orderWorker;

function isClientError(status) {
  return Number.isInteger(status) && status >= 400 && status < 500;
}

function startOrderWorker() {
  if (orderWorker) return orderWorker;

  orderWorker = new Worker(
    ORDER_QUEUE_NAME,
    async (job) => {
      try {
        if (job.name === 'create') {
          const order = await createOrder(job.data);
          return { ok: true, order };
        }
        if (job.name === 'status') {
          const order = await updateOrderStatus(job.data);
          return { ok: true, order };
        }
        if (job.name === 'delete') {
          const order = await deleteOrder(job.data.id);
          return { ok: true, order };
        }
        return { ok: false, status: 400, message: `Unknown order job: ${job.name}` };
      } catch (error) {
        if (isClientError(error.status)) {
          return { ok: false, status: error.status, message: error.message };
        }
        throw error;
      }
    },
    { connection: orderQueueConnection }
  );

  orderWorker.on('failed', async (job, error) => {
    console.error('Order job failed:', job?.id, error.message);
    if (!job) return;
    const maxAttempts = job.opts.attempts || 1;
    if (job.attemptsMade < maxAttempts) return;
    try {
      const deadLetterJob = await moveOrderJobToDeadLetter(job, error);
      console.error('Order job moved to dead letter:', deadLetterJob?.id);
    } catch (deadLetterError) {
      console.error('Dead letter move failed:', deadLetterError.message);
    }
  });

  orderWorker.on('ready', () => {
    console.log('Order BullMQ worker is ready');
  });

  return orderWorker;
}

module.exports = { startOrderWorker };
