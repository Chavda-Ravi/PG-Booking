import { model, Schema } from 'mongoose';

export const USER_ROLES = ['student', 'pg_owner', 'super_admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export interface User {
  name: string;
  email: string;
  phoneNumber: string;
  passwordHash: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (value: string) =>
          /^\+?[\d\s()-]+$/.test(value) &&
          value.replace(/\D/g, '').length >= 7 &&
          value.replace(/\D/g, '').length <= 15,
        message: 'Phone number must contain 7 to 15 digits.',
      },
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
      match: /\S/,
    },
    role: { type: String, required: true, enum: USER_ROLES },
    accountStatus: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'active',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_document, result) => {
        const { passwordHash: _passwordHash, ...safeUser } = result;
        return safeUser;
      },
    },
    toObject: {
      transform: (_document, result) => {
        const { passwordHash: _passwordHash, ...safeUser } = result;
        return safeUser;
      },
    },
  },
);

export const UserModel = model<User>('User', userSchema);

export function isDuplicateUserEmailError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000 &&
    'keyPattern' in error && typeof error.keyPattern === 'object' && error.keyPattern !== null &&
    'email' in error.keyPattern;
}
