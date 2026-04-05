import { Request, Response, NextFunction } from 'express';
import { tokenService } from '../services/TokenService';
import { AuthenticatedRequest } from '../types';
import { ApiError } from '../utils/ApiError';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  // 1. Check Authorization header (standard for API calls)
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  }

  // 2. Fall back to query param (needed for <video src> streaming — browsers
  //    cannot send custom headers for media element requests)
  if (!token && req.query.token) {
    token = req.query.token as string;
  }

  if (!token) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  try {
    const payload = tokenService.verifyAccessToken(token);
    (req as AuthenticatedRequest).user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      tenantId: payload.tenantId,
    };
    next();
  } catch (err) {
    next(err);
  }
}
