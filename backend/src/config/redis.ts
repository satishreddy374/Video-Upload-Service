import IORedis from 'ioredis';
import { env } from './env';
import { logger } from '../utils/logger';

let redisConnection: IORedis | null = null;

export function getRedisConnection(): IORedis {
  if (!redisConnection) {
    redisConnection = new IORedis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
    });

    redisConnection.on('connect', () => logger.info('Redis connection established'));
    redisConnection.on('error', (err: Error) => logger.error('Redis error', { error: err.message }));
    redisConnection.on('close', () => logger.warn('Redis connection closed'));
  }

  return redisConnection;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisConnection();
  await client.connect();
}

export async function disconnectRedis(): Promise<void> {
  if (redisConnection) {
    await redisConnection.quit();
    redisConnection = null;
    logger.info('Redis connection closed');
  }
}
