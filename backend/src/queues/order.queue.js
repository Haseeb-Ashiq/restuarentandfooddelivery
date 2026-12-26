const { Queue, QueueEvents } = require('bullmq');
const { orderQueueConnection } = require('./connection');

const ORDER_QUEUE_NAME = 'orders';

const orderQueue = new Queue(ORDER_QUEUE_NAME, {
  connection: orderQueueConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 400 },
    removeOnComplete: true,
    removeOnFail: true,
  },
});

const orderQueueEvents = new QueueEvents(ORDER_QUEUE_NAME, {
  connection: orderQueueConnection,
});

function isClientError(status) {
  return Number.isInteger(status) && status >= 400 && status < 500;
}

async function runOrderJob(name, data) {
  await orderQueueEvents.waitUntilReady();
  const job = await orderQueue.add(name, data);
  try {
    const result = await job.waitUntilFinished(orderQueueEvents, 20000);
    if (!result?.ok) {
      const error = new Error(result?.message || 'Order job failed.');
      error.status = result?.status || 500;
      throw error;
    }
    return result;
  } catch (error) {
    if (isClientError(error.status)) throw error;
    const failed = new Error(error.message || 'Order job failed.');
    failed.status = error.status || 500;
    throw failed;
  }
}

module.exports = {
  ORDER_QUEUE_NAME,
  orderQueue,
  orderQueueEvents,
  runOrderJob,
};
