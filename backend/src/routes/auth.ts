import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '../config/env.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { UserModel } from '../models/user.js';

export const authRouter = Router();

authRouter.post('/login', async (request, response) => {
  const { email, password } = request.body ?? {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) {
    response.status(400).json({ message: 'Enter a valid email and password.' });
    return;
  }
  try {
    const user = await UserModel.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      response.status(401).json({ message: 'Incorrect email or password.' });
      return;
    }
    if (user.accountStatus !== 'active') {
      response.status(403).json({ message: 'This account is suspended.' });
      return;
    }
    const config = jwtConfig();
    const token = jwt.sign({}, config.secret, { subject: user.id, expiresIn: config.expiresIn, algorithm: 'HS256' });
    response.json({
      token,
      expiresIn: config.expiresIn,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch {
    response.status(500).json({ message: 'Unable to log in. Please try again later.' });
  }
});

authRouter.get('/me', authenticate, (request, response) => {
  response.json({ user: request.auth });
});

for (const role of ['student', 'pg_owner', 'super_admin'] as const) {
  authRouter.get(`/dashboard/${role}`, authenticate, requireRole(role), (request, response) => {
    response.json({ user: request.auth });
  });
}
