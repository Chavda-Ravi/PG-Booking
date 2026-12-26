import bcrypt from 'bcrypt';

export const PASSWORD_REQUIREMENTS = 'Password must be at least 8 characters and no more than 72 UTF-8 bytes.';

export function isValidPassword(password: string): boolean {
  return password.length >= 8 && !!password.trim() && Buffer.byteLength(password, 'utf8') <= 72;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}
