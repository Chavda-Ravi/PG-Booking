import { UserModel, USER_ROLES, isDuplicateUserEmailError } from '../models/User.js';
import { hashPassword } from '../utils/password.js';

export { USER_ROLES };
export const ensureUserIndexes = () => UserModel.createIndexes();

export function findLoginAccount(email) {
  return UserModel.findOne({ email }).select('+passwordHash');
}

export function findSessionAccount(id) {
  return UserModel.findById(id);
}

export async function createAccount({ name, email, phoneNumber, role, password }) {
  const user = new UserModel({ name, email, phoneNumber, role, passwordHash: 'pending' });
  const validationError = user.validateSync();
  if (validationError) return { invalidFields: Object.keys(validationError.errors) };

  if (role === 'super_admin') await ensureUserIndexes();
  if (await UserModel.exists({ email: user.email })) return { duplicate: true };
  user.passwordHash = await hashPassword(password);
  try {
    await user.save();
  } catch (error) {
    if (isDuplicateUserEmailError(error)) return { duplicate: true };
    throw error;
  }
  const { id, accountStatus, createdAt, updatedAt } = user;
  return { user: {
    id, name: user.name, email: user.email, phoneNumber: user.phoneNumber,
    role, accountStatus, createdAt, updatedAt,
  } };
}
