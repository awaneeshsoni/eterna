import dotenv from 'dotenv';
dotenv.config();

interface Config {
  port: string | number;
  databaseUrl: string | undefined;
  redisUrl: string | undefined;
  upstashUrl: string | undefined;
  upstashToken: string | undefined;
}

export const config: Config = {
  port: process.env.PORT || 3000,
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  upstashUrl: process.env.UPSTASH_REDIS_REST_URL,
  upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN,
};