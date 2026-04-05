import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { apiRoutes } from './routes';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { globalRateLimiter } from './middlewares/rateLimiter';
import { logger } from './utils/logger';

export function createApp(): Application {
  const app = express();

  // ── Security headers ────────────────────────────────────────────────────────
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          mediaSrc: ["'self'", 'blob:'],
        },
      },
    }),
  );

  // ── CORS ────────────────────────────────────────────────────────────────────
  const isLocalOrigin = (origin: string): boolean =>
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (curl, mobile apps, server-to-server)
        if (!origin) return callback(null, true);
        // In development: allow any localhost port automatically
        if (env.IS_DEVELOPMENT && isLocalOrigin(origin)) return callback(null, true);
        // In production: check against explicit allowlist
        if (env.CORS_ORIGINS.includes(origin)) return callback(null, true);
        callback(new Error(`CORS policy: origin ${origin} not allowed`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
    }),
  );

  // ── Parsing ─────────────────────────────────────────────────────────────────
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(compression());

  // ── Request logging ─────────────────────────────────────────────────────────
  if (env.IS_DEVELOPMENT) {
    app.use(morgan('dev'));
  } else {
    app.use(
      morgan('combined', {
        stream: { write: (msg: string) => logger.http(msg.trim()) },
        skip: (req) => req.url === '/health',
      }),
    );
  }

  // ── Trust proxy (required for rate limiting behind reverse proxy) ────────────
  app.set('trust proxy', 1);

  // ── Global rate limiting ────────────────────────────────────────────────────
  app.use(globalRateLimiter);

  // ── Health check ────────────────────────────────────────────────────────────
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      version: process.env.npm_package_version ?? '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // ── API routes ──────────────────────────────────────────────────────────────
  app.use(env.API_PREFIX, apiRoutes);

  // ── 404 handler ─────────────────────────────────────────────────────────────
  app.use(notFoundHandler);

  // ── Centralized error handler ───────────────────────────────────────────────
  app.use(errorHandler);

  return app;
}
