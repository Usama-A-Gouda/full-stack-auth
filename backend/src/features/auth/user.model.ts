import { Schema, HydratedDocument, Types } from 'mongoose';
import { COLLECTIONS } from '@/core/constants/collections';

export const USER_MODEL = 'User';
export interface User {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  isEmailVerified: boolean;
  otpDigest?: string;
  otpExpiresAt?: Date;
  otpAttempts?: number;
  createdAt: Date;
  updatedAt: Date;
}
export type UserDocument = HydratedDocument<User>;
export const userSchema = new Schema<User>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    isEmailVerified: { type: Boolean, default: false, required: true },
    otpDigest: { type: String, select: false },
    otpExpiresAt: Date,
    otpAttempts: Number,
  },
  { collection: COLLECTIONS.USERS, timestamps: true, bufferCommands: false },
);
userSchema.index({ email: 1 }, { unique: true });
