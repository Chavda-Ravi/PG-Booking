import type { Request, Response } from 'express';
import { hashPassword, isValidPassword, PASSWORD_REQUIREMENTS } from '../auth/password.js';
import { isDuplicateUserEmailError, UserModel } from '../models/user.js';

export async function register(request: Request, response: Response): Promise<void> {
  const { name, email, phoneNumber, password, role } = request.body ?? {};
  if (![name, email, phoneNumber, password, role].every((value) => typeof value === 'string')) {
    response.status(400).json({ message: 'Name, email, phone number, password and user type are required.' });
    return;
  }
  if (role !== 'student' && role !== 'pg_owner') {
    response.status(400).json({ message: 'User type must be Student or PG Owner.' });
    return;
  }
  if (!isValidPassword(password)) {
    response.status(400).json({ message: PASSWORD_REQUIREMENTS });
    return;
  }

  const user = new UserModel({ name, email, phoneNumber, role, passwordHash: 'pending' });
  const validationError = user.validateSync();
  if (validationError) {
    const messages: Record<string, string> = {
      name: 'Name is required and must be at most 100 characters.',
      email: 'Enter a valid email address of at most 254 characters.',
      phoneNumber: 'Enter a phone number containing 7 to 15 digits.',
    };
    const message = Object.keys(validationError.errors)
      .map((field) => messages[field] ?? `Invalid ${field}.`)
      .join(' ');
    response.status(400).json({ message });
    return;
  }

  try {
    if (await UserModel.exists({ email: user.email })) {
      response.status(409).json({ message: 'An account with this email already exists.' });
      return;
    }

    user.passwordHash = await hashPassword(password);
    await user.save();
    response.status(201).json({
      message: 'Registration successful.',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        accountStatus: user.accountStatus,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    if (isDuplicateUserEmailError(error)) {
      response.status(409).json({ message: 'An account with this email already exists.' });
      return;
    }
    console.error('Registration failed.');
    response.status(500).json({ message: 'Unable to register. Please try again later.' });
  }
}
