import { Redis } from "@upstash/redis";

const hasRedisEnv = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
);

// Only create a client when env is set — avoids Upstash spam in local/dev.
export const redis: Redis | null = hasRedisEnv ? Redis.fromEnv() : null;
