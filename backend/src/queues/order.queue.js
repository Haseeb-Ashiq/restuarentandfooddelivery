const { Queue, QueueEvents } = require('bullmq');
const { orderQueueConnection } = require('./connection');

const ORDER_QUEUE_NAME = 'orders';
const ORDER_DEAD_LETTER_QUEUE_NAME = 'orders-dead-letter';

const orderQueue = new Queue(ORDER_QUEUE_NAME, {
  connection: orderQueueConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 400 },
    removeOnComplete: 100,
    removeOnFail: 100,
  },
});

const orderDeadLetterQueue = new Queue(ORDER_DEAD_LETTER_QUEUE_NAME, {
  connection: orderQueueConnection,
  defaultJobOptions: {
    removeOnComplete: false,
    removeOnFail: false,
  },
});

const orderQueueEvents = new QueueEvents(ORDER_QUEUE_NAME, {
  connection: orderQueueConnection,
});

function isClientError(status) {
  return Number.isInteger(status) && status >= 400 && status < 500;
}

async function moveOrderJobToDeadLetter(job, error) {
  if (!job) return null;
  const deadLetterJob = await orderDeadLetterQueue.add(
    'dead-letter',
    {
      originalJobId: job.id,
      originalName: job.name,
      data: job.data,
      attemptsMade: job.attemptsMade,
      failedReason: error?.message || job.failedReason || 'Order job failed.',
      failedAt: new Date().toISOString(),
      state: 'dead-letter',
    },
    { jobId: `dlq-${job.id}` }
  );
  return deadLetterJob;
}

async function listDeadLetterJobs() {
  const jobs = await orderDeadLetterQueue.getJobs(['waiting', 'delayed', 'paused', 'failed']);
  return jobs.map((job) => ({
    id: job.id,
    name: job.name,
    state: 'dead-letter',
    originalJobId: job.data?.originalJobId,
    originalName: job.data?.originalName,
    data: job.data?.data,
    attemptsMade: job.data?.attemptsMade,
    failedReason: job.data?.failedReason,
    failedAt: job.data?.failedAt,
  }));
}

async function retryDeadLetterJob(id) {
  const job = await orderDeadLetterQueue.getJob(id);
  if (!job) {
    const error = new Error('Dead letter job not found.');
    error.status = 404;
    throw error;
  }
  const originalName = job.data?.originalName;
  const originalData = job.data?.data;
  if (!originalName) {
    const error = new Error('Dead letter job is missing the original order payload.');
    error.status = 400;
    throw error;
  }
  const retried = await orderQueue.add(originalName, originalData);
  await job.remove();
  return { id: retried.id, name: retried.name };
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
    const failed = new Error(error.message || 'Order job failed after retries.');
    failed.status = error.status || 500;
    throw failed;
  }
}

module.exports = {
  ORDER_QUEUE_NAME,
  ORDER_DEAD_LETTER_QUEUE_NAME,
  orderQueue,
  orderDeadLetterQueue,
  orderQueueEvents,
  runOrderJob,
  moveOrderJobToDeadLetter,
  listDeadLetterJobs,
  retryDeadLetterJob,
};
