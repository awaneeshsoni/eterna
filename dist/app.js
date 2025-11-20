"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const fastify_1 = __importDefault(require("fastify"));
const websocket_1 = __importDefault(require("@fastify/websocket"));
const queue_1 = require("./queue");
const prisma_1 = require("./prisma");
const redis_1 = require("./redis");
const events_1 = require("events");
const orderEvents = new events_1.EventEmitter();
exports.app = (0, fastify_1.default)({ logger: true });
exports.app.register(websocket_1.default);
// POST /api/orders/execute
exports.app.post('/api/orders/execute', async (request, reply) => {
    const { tokenIn, tokenOut, amount, slippageTolerance, type = 'MARKET' } = request.body;
    if (!tokenIn || !tokenOut || !amount) {
        return reply.status(400).send({ error: 'Missing required fields' });
    }
    const order = await prisma_1.prisma.order.create({
        data: {
            type,
            side: 'BUY',
            tokenIn,
            tokenOut,
            amount,
            status: 'pending',
        },
    });
    await queue_1.orderQueue.add('execute-order', {
        orderId: order.id,
        tokenIn,
        tokenOut,
        amount,
        slippageTolerance,
    }, {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 1000,
        },
    });
    return { orderId: order.id, status: 'pending' };
});
// WebSocket endpoint
exports.app.register(async function (fastify) {
    fastify.get('/ws/orders/:orderId', { websocket: true }, async (connection, req) => {
        const { orderId } = req.params;
        const socket = connection.socket || connection;
        // Check current status
        const cached = await redis_1.upstashRedis.get(`order:${orderId}`);
        if (cached) {
            socket.send(JSON.stringify(cached));
        }
        else {
            const order = await prisma_1.prisma.order.findUnique({ where: { id: orderId } });
            if (order) {
                socket.send(JSON.stringify({ status: order.status, txHash: order.txHash, error: order.error }));
            }
        }
        // Subscribe to updates
        const handler = (data) => {
            socket.send(JSON.stringify(data));
        };
        orderEvents.on(`order:${orderId}`, handler);
        socket.on('close', () => {
            orderEvents.off(`order:${orderId}`, handler);
        });
    });
});
