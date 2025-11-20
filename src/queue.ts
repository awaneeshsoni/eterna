import { Queue, Worker } from 'bullmq';
import { redisConnection, upstashRedis } from './redis';
import { prisma } from './prisma';
import { dexRouter } from './dex';
import { EventEmitter } from 'events';

const QUEUE_NAME = 'order-execution';
const orderEvents = new EventEmitter();

export const orderQueue = new Queue(QUEUE_NAME, {
  connection: redisConnection,
});

const updateStatus = async (orderId: string, status: string, data?: any) => {
  await prisma.order.update({
    where: { id: orderId },
    data: { status, ...data },
  });

  // Update Active Order in Redis (Upstash)
  await upstashRedis.set(`order:${orderId}`, JSON.stringify({ status, ...data }));

  // Emit Event for WebSocket
  orderEvents.emit(`order:${orderId}`, { status, ...data });
};

export const setupWorker = () => {
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      const { orderId, tokenIn, tokenOut, amount, slippageTolerance } = job.data;
      try {
        await updateStatus(orderId, 'pending');
        await new Promise((r) => setTimeout(r, 1000));

        await updateStatus(orderId, 'routing');
        await new Promise((r) => setTimeout(r, 1000));
        const bestQuote = await dexRouter.getBestQuote(tokenIn, tokenOut, amount, slippageTolerance);
        console.log(`Selected DEX: ${bestQuote.dex} for Order ${orderId}`);
        
        await updateStatus(orderId, 'building');
        
        await updateStatus(orderId, 'submitted');
        
        const result = await dexRouter.executeSwap(bestQuote.dex, orderId);
        await updateStatus(orderId, 'confirmed', {
          txHash: result.txHash,
        });
        console.log("Completed Order ${orderId}");

      } catch (error: any) {
        console.error(`Order ${orderId} failed:`, error);
        await updateStatus(orderId, 'failed', { error: error.message });
        throw error; 
        // For BullMQ retry
      }
    },
    {
      connection: redisConnection,
      concurrency: 10, 
      // Handle 10 concurrent orders
      limiter: {
        max: 100,
        duration: 60000, 
        // 100 orders per minute
      },
    }
  );

  worker.on('failed', async (job, err) => {
    if (job && job.attemptsMade >= 3) {
       await updateStatus(job.data.orderId, 'failed', { error: 'Max retries exceeded: ' + err.message });
    }
  });

  return worker;
};