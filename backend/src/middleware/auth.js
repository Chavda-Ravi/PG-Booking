import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { jwtConfig } from '../config/env.js';
import { USER_ROLES, UserModel } from '../models/user.js';

export async function authenticate(request, response, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(request.get('authorization') ?? '');
  if (!match) {
    response.status(401).json({ message: 'Authentication required.' });
    return;
  }
  let id;
  try {
    const payload = jwt.verify(match[1], jwtConfig().secret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.exp !== 'number' ||
        !payload.sub || !mongoose.isValidObjectId(payload.sub)) {
      throw new Error('Invalid token');
    }
    id = payload.sub;
  } catch {
    response.status(401).json({ message: 'Session expired or invalid. Please log in.' });
    return;
  }
  try {
    const user = await UserModel.findById(id);
    if (!user || user.accountStatus !== 'active' || !USER_ROLES.includes(user.role)) {
      response.status(401).json({ message: 'Session expired or invalid. Please log in.' });
      return;
    }
    request.auth = { id: user.id, role: user.role, name: user.name, email: user.email };
    next();
  } catch {
    response.status(500).json({ message: 'Unable to verify session. Please try again.' });
  }
}

export function requireRole(role, message = 'You do not have access to this dashboard.') {
  return (request, response, next) => {
    if (request.auth?.role !== role) {
      response.status(403).json({ message });
      return;
    }
    next();
  };
}
