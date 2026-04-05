import { FilterQuery, Types } from 'mongoose';
import { User, IUser } from '../models/User';
import { UserRole } from '../types';

export class UserRepository {
  async findById(id: string): Promise<IUser | null> {
    return User.findById(id).exec();
  }

  async findByIdWithPassword(id: string): Promise<IUser | null> {
    return User.findById(id).select('+passwordHash +tokenFamily').exec();
  }

  async findByEmail(email: string): Promise<IUser | null> {
    return User.findOne({ email: email.toLowerCase() }).exec();
  }

  async findByEmailWithPassword(email: string): Promise<IUser | null> {
    return User.findOne({ email: email.toLowerCase() }).select('+passwordHash +tokenFamily').exec();
  }

  async findByTenantId(tenantId: string): Promise<IUser[]> {
    return User.find({ tenantId, isActive: true }).exec();
  }

  async create(data: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    tenantId: string;
    tokenFamily: string;
  }): Promise<IUser> {
    const user = new User(data);
    return user.save();
  }

  async updateLastLogin(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, { lastLoginAt: new Date() }).exec();
  }

  async updateTokenFamily(userId: string, tokenFamily: string): Promise<void> {
    await User.findByIdAndUpdate(userId, { tokenFamily }).exec();
  }

  async updateRole(userId: string, role: UserRole): Promise<IUser | null> {
    return User.findByIdAndUpdate(userId, { role }, { new: true }).exec();
  }

  async deactivate(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, { isActive: false }).exec();
  }

  async existsByEmail(email: string): Promise<boolean> {
    const count = await User.countDocuments({ email: email.toLowerCase() });
    return count > 0;
  }
}
