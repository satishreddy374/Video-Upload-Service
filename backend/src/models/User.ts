import mongoose, { Document, Schema, Model, Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole } from '../types';

export interface IUser extends Document {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  tenantId: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  tokenFamily: string;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
  fullName(): string;
}

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      // Default to EDITOR so self-registered users can upload videos immediately.
      // Use UserRole.VIEWER only for read-only accounts created by admins.
      default: UserRole.EDITOR,
      index: true,
    },
    tenantId: {
      type: String,
      required: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    tokenFamily: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
userSchema.index({ tenantId: 1, role: 1 });

userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash as string);
};

userSchema.methods.fullName = function (): string {
  return `${this.firstName as string} ${this.lastName as string}`;
};

userSchema.pre('save', function (next) {
  next();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
userSchema.set('toJSON', {
  transform: (_doc: unknown, ret: { passwordHash?: unknown; tokenFamily?: unknown }) => {
    delete ret.passwordHash;
    delete ret.tokenFamily;
    return ret;
  },
});

export const User: Model<IUser> = mongoose.model<IUser>('User', userSchema);
