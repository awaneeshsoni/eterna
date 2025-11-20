"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.upstashRedis = exports.redisConnection = void 0;
const redis_1 = require("@upstash/redis");
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("./config");
if (!config_1.config.redisUrl) {
    throw new Error('REDIS_URL is not defined in environment variables');
}
// For BullMQ
const isRedisTls = config_1.config.redisUrl.startsWith('rediss://');
exports.redisConnection = new ioredis_1.default(config_1.config.redisUrl, {
    maxRetriesPerRequest: null, // Required by BullMQ
    ...(isRedisTls ? { tls: { rejectUnauthorized: false } } : {}),
});
// For simple State tracking and update operations (HTTP)
exports.upstashRedis = new redis_1.Redis({
    url: config_1.config.upstashUrl,
    token: config_1.config.upstashToken,
});
