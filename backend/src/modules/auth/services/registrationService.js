import { isValidPassword, PASSWORD_REQUIREMENTS } from '../../users/utils/password.js';
import { createAccount } from '../../users/repositories/accountRepository.js';

export async function registerAccount(body) {
  const { name, email, phoneNumber, password, role } = body ?? {};
  if (![name, email, phoneNumber, password, role].every((value) => typeof value === 'string')) {
    return { invalid: 'Name, email, phone number, password and user type are required.' };
  }
  if (role !== 'student' && role !== 'pg_owner') {
    return { invalid: 'User type must be Student or PG Owner.' };
  }
  if (!isValidPassword(password)) {
    return { invalid: PASSWORD_REQUIREMENTS };
  }

  const result = await createAccount({ name, email, phoneNumber, role, password });
  if (result.invalidFields) {
    const messages = {
      name: 'Name is required and must be at most 100 characters.',
      email: 'Enter a valid email address of at most 254 characters.',
      phoneNumber: 'Enter a phone number containing 7 to 15 digits.',
    };
    const message = result.invalidFields
      .map((field) => messages[field] ?? `Invalid ${field}.`)
      .join(' ');
    return { invalid: message };
  }

  return result;
}
