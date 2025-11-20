import { Redis } from '@upstash/redis';
import IORedis from 'ioredis';
import { config } from './config';

if (!config.redisUrl) {
  throw new Error('REDIS_URL is not defined in environment variables');
}

// For BullMQ
const isRedisTls = config.redisUrl.startsWith('rediss://');
export const redisConnection = new IORedis(config.redisUrl, {
  maxRetriesPerRequest: null, // Required by BullMQ
  ...(isRedisTls ? { tls: { rejectUnauthorized: false } } : {}),
});

// For simple State tracking and update operations (HTTP)
export const upstashRedis = new Redis({
  url: config.upstashUrl,
  token: config.upstashToken,
});
