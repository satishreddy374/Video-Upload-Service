import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { UserRepository } from '../repositories/UserRepository';
import { RefreshTokenRepository } from '../repositories/RefreshTokenRepository';
import { TokenService } from './TokenService';
import { ApiError } from '../utils/ApiError';
import { UserRole } from '../types';
import { IUser } from '../models/User';

const BCRYPT_ROUNDS = 12;

interface RegisterDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /**
   * Role is intentionally optional and only settable by admin-level callers
   * (e.g. an admin provisioning a viewer account). Public self-registration
   * always resolves to EDITOR so users can upload immediately.
   */
  role?: UserRole;
  tenantId?: string;
}

interface LoginDto {
  email: string;
  password: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: Partial<IUser>;
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly refreshTokenRepo: RefreshTokenRepository,
    private readonly tokenService: TokenService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokens> {
    const exists = await this.userRepo.existsByEmail(dto.email);
    if (exists) {
      throw ApiError.conflict('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const tokenFamily = this.tokenService.generateTokenFamily();
    const tenantId = dto.tenantId ?? crypto.randomUUID();

    const user = await this.userRepo.create({
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      // Self-registration defaults to EDITOR (can upload videos).
      // An explicit role override is only used when an admin provisions
      // a restricted account programmatically — never from a public endpoint.
      role: dto.role ?? UserRole.EDITOR,
      tenantId,
      tokenFamily,
    });

    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.userRepo.findByEmailWithPassword(dto.email);
    if (!user || !user.isActive) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    const valid = await user.comparePassword(dto.password);
    if (!valid) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    await this.userRepo.updateLastLogin(user.id as string);
    return this.issueTokens(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokens> {
    const payload = this.tokenService.verifyRefreshToken(rawRefreshToken);

    const stored = await this.refreshTokenRepo.findByRawToken(rawRefreshToken);
    if (!stored) {
      // Possible token reuse — revoke entire family (refresh token rotation security)
      await this.refreshTokenRepo.revokeByFamily(payload.tokenFamily);
      throw ApiError.unauthorized('Refresh token reuse detected. Please log in again.');
    }

    const user = await this.userRepo.findByIdWithPassword(payload.sub);
    if (!user || !user.isActive) {
      throw ApiError.unauthorized('User not found or inactive');
    }

    // Rotate: revoke old token, issue new family
    await this.refreshTokenRepo.revokeByFamily(payload.tokenFamily);
    const newFamily = this.tokenService.generateTokenFamily();
    await this.userRepo.updateTokenFamily(user.id as string, newFamily);

    return this.issueTokens(user, newFamily);
  }

  async logout(rawRefreshToken: string): Promise<void> {
    try {
      const payload = this.tokenService.verifyRefreshToken(rawRefreshToken);
      await this.refreshTokenRepo.revokeByFamily(payload.tokenFamily);
    } catch {
      // Even if token is invalid, treat logout as successful
    }
  }

  async logoutAll(userId: string): Promise<void> {
    await this.refreshTokenRepo.revokeByUserId(userId);
    const newFamily = this.tokenService.generateTokenFamily();
    await this.userRepo.updateTokenFamily(userId, newFamily);
  }

  private async issueTokens(user: IUser, overrideFamily?: string): Promise<AuthTokens> {
    const tokenFamily = overrideFamily ?? (user.tokenFamily as string);

    const accessToken = this.tokenService.generateAccessToken({
      sub: user.id as string,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
    });

    const rawRefreshToken = this.tokenService.generateRefreshToken(user.id as string, tokenFamily);
    const expiresAt = this.tokenService.getRefreshTokenExpiry();

    await this.refreshTokenRepo.create(user.id as string, rawRefreshToken, tokenFamily, expiresAt);

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: user.toJSON() as Partial<IUser>,
    };
  }
}
