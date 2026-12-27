import { isValidPassword, PASSWORD_REQUIREMENTS } from '../utils/password.js';
import { createAccount } from '../repositories/accountRepository.js';

export async function provisionSuperAdmin({ name, email, phoneNumber, password }) {
  if (!isValidPassword(password)) {
    return { created: false, message: PASSWORD_REQUIREMENTS };
  }

  const result = await createAccount({ name, email, phoneNumber, password, role: 'super_admin' });
  if (result.invalidFields) {
    return { created: false, message: 'Enter a valid name, email address, and phone number.' };
  }
  if (result.duplicate) {
    return { created: false, message: 'An account with this email already exists.' };
  }
  return { created: true, message: 'Super Admin account created.' };
}
