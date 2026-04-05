import crypto from 'crypto';
import { RefreshToken, IRefreshToken } from '../models/RefreshToken';
import { Types } from 'mongoose';

export class RefreshTokenRepository {
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async create(
    userId: string,
    rawToken: string,
    tokenFamily: string,
    expiresAt: Date,
  ): Promise<IRefreshToken> {
    const tokenHash = this.hashToken(rawToken);
    const doc = new RefreshToken({
      userId: new Types.ObjectId(userId),
      tokenHash,
      tokenFamily,
      expiresAt,
    });
    return doc.save();
  }

  async findByRawToken(rawToken: string): Promise<IRefreshToken | null> {
    const tokenHash = this.hashToken(rawToken);
    return RefreshToken.findOne({ tokenHash, isRevoked: false }).exec();
  }

  async revokeByFamily(tokenFamily: string): Promise<void> {
    await RefreshToken.updateMany({ tokenFamily }, { isRevoked: true }).exec();
  }

  async revokeByUserId(userId: string): Promise<void> {
    await RefreshToken.updateMany(
      { userId: new Types.ObjectId(userId) },
      { isRevoked: true },
    ).exec();
  }

  async deleteExpired(): Promise<void> {
    await RefreshToken.deleteMany({ expiresAt: { $lt: new Date() } }).exec();
  }
}
