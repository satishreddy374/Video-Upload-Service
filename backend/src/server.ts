import 'dotenv/config';
import http from 'http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { connectRedis, disconnectRedis } from './config/redis';
import { initializeSocketServer } from './sockets/socketServer';
import { startVideoWorker } from './workers/videoWorker';
import { env } from './config/env';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  // ── Infrastructure connections ───────────────────────────────────────────
  await connectDatabase();
  await connectRedis();

  // ── HTTP + Socket.io server ──────────────────────────────────────────────
  const app = createApp();
  const httpServer = http.createServer(app);
  initializeSocketServer(httpServer);

  // ── Background worker ────────────────────────────────────────────────────
  const worker = startVideoWorker();

  // ── Start listening ──────────────────────────────────────────────────────
  httpServer.listen(env.PORT, () => {
    logger.info(`Server started`, {
      port: env.PORT,
      env: env.NODE_ENV,
      apiPrefix: env.API_PREFIX,
    });
  });

  // ── Graceful shutdown ────────────────────────────────────────────────────
  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`Received ${signal}. Starting graceful shutdown...`);

    httpServer.close(async () => {
      try {
        await worker.close();
        await disconnectDatabase();
        await disconnectRedis();
        logger.info('Graceful shutdown complete');
        process.exit(0);
      } catch (err) {
        logger.error('Error during shutdown', { error: err });
        process.exit(1);
      }
    });

    // Force shutdown after 30s
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  };

  process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
  process.on('SIGINT', () => { void shutdown('SIGINT'); });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
    void shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', { reason });
    void shutdown('unhandledRejection');
  });
}

bootstrap().catch((err: unknown) => {
  logger.error('Bootstrap failed', { error: err });
  process.exit(1);
});
