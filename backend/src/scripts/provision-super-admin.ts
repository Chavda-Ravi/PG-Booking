import { hashPassword, isValidPassword, PASSWORD_REQUIREMENTS } from '../auth/password.js';
import { isDuplicateUserEmailError, UserModel } from '../models/user.js';

interface SuperAdminCredentials {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export async function provisionSuperAdmin({ name, email, phoneNumber, password }: SuperAdminCredentials) {
  if (!isValidPassword(password)) {
    return { created: false, message: PASSWORD_REQUIREMENTS };
  }

  const user = new UserModel({ name, email, phoneNumber, role: 'super_admin', passwordHash: 'pending' });
  const validationError = user.validateSync();
  if (validationError) {
    return { created: false, message: 'Enter a valid name, email address, and phone number.' };
  }

  const duplicate = { created: false, message: 'An account with this email already exists.' };
  // Build the unique index before checking or inserting, including on a fresh database.
  await UserModel.createIndexes();
  if (await UserModel.exists({ email: user.email })) {
    return duplicate;
  }

  user.passwordHash = await hashPassword(password);
  try {
    await user.save();
  } catch (error) {
    if (isDuplicateUserEmailError(error)) {
      return duplicate;
    }
    throw error;
  }

  return { created: true, message: 'Super Admin account created.' };
}
