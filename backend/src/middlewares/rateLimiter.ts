import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { ApiResponse } from '../types';

const rateLimitResponse: ApiResponse = {
  success: false,
  message: 'Too many requests. Please try again later.',
};

export const globalRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitResponse,
  skip: (req) => req.path === '/health',
});

export const uploadRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: env.RATE_LIMIT_UPLOAD_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Upload limit reached. Maximum 10 uploads per hour.' },
  keyGenerator: (req) => {
    // Rate limit per user, not per IP
    const authReq = req as { user?: { id: string } };
    return authReq.user?.id ?? req.ip ?? 'unknown';
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many auth attempts. Please try again in 15 minutes.' },
});
