"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupWorker = exports.orderQueue = void 0;
const bullmq_1 = require("bullmq");
const redis_1 = require("./redis");
const prisma_1 = require("./prisma");
const dex_1 = require("./dex");
const events_1 = require("events");
const QUEUE_NAME = 'order-execution';
const orderEvents = new events_1.EventEmitter();
exports.orderQueue = new bullmq_1.Queue(QUEUE_NAME, {
    connection: redis_1.redisConnection,
});
const updateStatus = async (orderId, status, data) => {
    await prisma_1.prisma.order.update({
        where: { id: orderId },
        data: { status, ...data },
    });
    // Update Active Order in Redis (Upstash)
    await redis_1.upstashRedis.set(`order:${orderId}`, JSON.stringify({ status, ...data }));
    // Emit Event for WebSocket
    orderEvents.emit(`order:${orderId}`, { status, ...data });
};
const setupWorker = () => {
    const worker = new bullmq_1.Worker(QUEUE_NAME, async (job) => {
        const { orderId, tokenIn, tokenOut, amount, slippageTolerance } = job.data;
        try {
            await updateStatus(orderId, 'pending');
            await new Promise((r) => setTimeout(r, 1000));
            await updateStatus(orderId, 'routing');
            await new Promise((r) => setTimeout(r, 1000));
            const bestQuote = await dex_1.dexRouter.getBestQuote(tokenIn, tokenOut, amount, slippageTolerance);
            console.log(`Selected DEX: ${bestQuote.dex} for Order ${orderId}`);
            await updateStatus(orderId, 'building');
            await updateStatus(orderId, 'submitted');
            const result = await dex_1.dexRouter.executeSwap(bestQuote.dex, orderId);
            await updateStatus(orderId, 'confirmed', {
                txHash: result.txHash,
            });
            console.log("Completed Order ${orderId}");
        }
        catch (error) {
            console.error(`Order ${orderId} failed:`, error);
            await updateStatus(orderId, 'failed', { error: error.message });
            throw error;
            // For BullMQ retry
        }
    }, {
        connection: redis_1.redisConnection,
        concurrency: 10,
        // Handle 10 concurrent orders
        limiter: {
            max: 100,
            duration: 60000,
            // 100 orders per minute
        },
    });
    worker.on('failed', async (job, err) => {
        if (job && job.attemptsMade >= 3) {
            await updateStatus(job.data.orderId, 'failed', { error: 'Max retries exceeded: ' + err.message });
        }
    });
    return worker;
};
exports.setupWorker = setupWorker;
