import { Request, Response } from 'express';
import { AuthService } from '../services/AuthService';
import { UserRepository } from '../repositories/UserRepository';
import { RefreshTokenRepository } from '../repositories/RefreshTokenRepository';
import { tokenService } from '../services/TokenService';
import { sendSuccess, sendCreated } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { AuthenticatedRequest } from '../types';

const authService = new AuthService(
  new UserRepository(),
  new RefreshTokenRepository(),
  tokenService,
);

export const AuthController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    // Deliberately omit `role` from the destructure — the public register
    // endpoint must never accept a caller-supplied role. Role assignment is
    // controlled entirely by AuthService (defaults to EDITOR). Admins can
    // update roles via a separate privileged endpoint.
    const { email, password, firstName, lastName } = req.body as {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
    };

    const tokens = await authService.register({ email, password, firstName, lastName });

    // Deliver refresh token as HttpOnly cookie, access token in body
    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth/refresh',
    });

    return sendCreated(res, { accessToken: tokens.accessToken, user: tokens.user }, 'Account created successfully');
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body as { email: string; password: string };
    const tokens = await authService.login({ email, password });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth/refresh',
    });

    return sendSuccess(res, { accessToken: tokens.accessToken, user: tokens.user }, 'Login successful');
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    // Support both cookie and request body
    const rawToken = (req.cookies as Record<string, string>)?.refreshToken
      ?? (req.body as { refreshToken?: string }).refreshToken;

    if (!rawToken) {
      res.status(401).json({ success: false, message: 'Refresh token required' });
      return;
    }

    const tokens = await authService.refresh(rawToken);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth/refresh',
    });

    return sendSuccess(res, { accessToken: tokens.accessToken, user: tokens.user }, 'Token refreshed');
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    const rawToken = (req.cookies as Record<string, string>)?.refreshToken
      ?? (req.body as { refreshToken?: string }).refreshToken;

    if (rawToken) {
      await authService.logout(rawToken);
    }

    res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });
    return sendSuccess(res, null, 'Logged out successfully');
  }),

  logoutAll: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await authService.logoutAll(authReq.user.id);
    res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });
    return sendSuccess(res, null, 'All sessions terminated');
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const userRepo = new UserRepository();
    const user = await userRepo.findById(authReq.user.id);
    return sendSuccess(res, user, 'User profile');
  }),
};
