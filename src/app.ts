import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { orderQueue } from './queue';
import { prisma } from './prisma';
import { upstashRedis } from './redis';
import { EventEmitter } from 'events';

const orderEvents = new EventEmitter();
export const app = Fastify({ logger: true });

app.register(websocket);

// POST /api/orders/execute
app.post('/api/orders/execute', async (request, reply) => {
  const { tokenIn, tokenOut, amount, slippageTolerance, type = 'MARKET' } = request.body as any;

  if (!tokenIn || !tokenOut || !amount) {
    return reply.status(400).send({ error: 'Missing required fields' });
  }


  const order = await prisma.order.create({
    data: {
      type,
      side: 'BUY',
      tokenIn,
      tokenOut,
      amount,
      status: 'pending',
    },
  });

  await orderQueue.add('execute-order', {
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
app.register(async function (fastify) {
  fastify.get('/ws/orders/:orderId', { websocket: true }, async (connection: any, req) => {
    const { orderId } = req.params as { orderId: string };
    const socket = connection.socket || connection;
    // Check current status
    const cached = await upstashRedis.get(`order:${orderId}`) as any;
    if (cached) {
        socket.send(JSON.stringify(cached));
    } else {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (order) {
            socket.send(JSON.stringify({ status: order.status, txHash: order.txHash, error: order.error }));
        }
    }

    // Subscribe to updates
    const handler = (data: any) => {
      socket.send(JSON.stringify(data));
    };
    orderEvents.on(`order:${orderId}`, handler);
    socket.on('close', () => {
      orderEvents.off(`order:${orderId}`, handler);
    });
  });
});