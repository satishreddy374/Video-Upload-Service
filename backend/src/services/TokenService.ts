import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import ms from 'ms';
import { env } from '../config/env';
import { JwtAccessPayload, JwtRefreshPayload, UserRole } from '../types';
import { ApiError } from '../utils/ApiError';

export class TokenService {
  generateAccessToken(payload: Omit<JwtAccessPayload, 'iat' | 'exp'>): string {
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      algorithm: 'HS256',
    });
  }

  generateRefreshToken(userId: string, tokenFamily: string): string {
    const payload: Omit<JwtRefreshPayload, 'iat' | 'exp'> = { sub: userId, tokenFamily };
    return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
      algorithm: 'HS256',
    });
  }

  verifyAccessToken(token: string): JwtAccessPayload {
    try {
      return jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtAccessPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw ApiError.unauthorized('Access token expired');
      }
      throw ApiError.unauthorized('Invalid access token');
    }
  }

  verifyRefreshToken(token: string): JwtRefreshPayload {
    try {
      return jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtRefreshPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw ApiError.unauthorized('Refresh token expired');
      }
      throw ApiError.unauthorized('Invalid refresh token');
    }
  }

  generateTokenFamily(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  getRefreshTokenExpiry(): Date {
    const durationMs = ms(env.JWT_REFRESH_EXPIRES_IN);
    return new Date(Date.now() + durationMs);
  }
}

export const tokenService = new TokenService();
