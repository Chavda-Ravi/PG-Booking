import 'dotenv/config';

const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

export const env = {
  port,
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI?.trim(),
};

export function jwtConfig() {
  const secret = process.env.JWT_SECRET;
  const expiresIn = Number(process.env.JWT_EXPIRES_IN_SECONDS);
  if (!secret || secret.trim().length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }
  if (!Number.isSafeInteger(expiresIn) || expiresIn < 1 || expiresIn > 2147483647) {
    throw new Error('JWT_EXPIRES_IN_SECONDS must be a positive integer.');
  }
  return { secret, expiresIn };
}
