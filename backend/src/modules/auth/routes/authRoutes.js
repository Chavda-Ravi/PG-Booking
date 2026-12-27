import { Router } from 'express';
import { USER_ROLES } from '../../users/repositories/accountRepository.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import { register, login, currentUser } from '../controllers/authController.js';

export const authRouter = Router();
authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.get('/me', authenticate, currentUser);

for (const role of USER_ROLES) {
  authRouter.get('/dashboard/' + role, authenticate, requireRole(role), currentUser);
}
