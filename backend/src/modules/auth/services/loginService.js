import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '../../../config/env.js';
import { findLoginAccount } from '../../users/repositories/accountRepository.js';

export async function loginAccount({ email, password }) {
  const user = await findLoginAccount(email.trim().toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return { incorrect: true };
  if (user.accountStatus !== 'active') return { suspended: true };

  const { secret, expiresIn } = jwtConfig();
  const token = jwt.sign({}, secret, { subject: user.id, expiresIn, algorithm: 'HS256' });
  return { token, expiresIn, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}
