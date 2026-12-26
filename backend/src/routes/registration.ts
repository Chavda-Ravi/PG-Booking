import { Router } from 'express';
import { register } from '../controllers/registration.js';

export const registrationRouter = Router();
registrationRouter.post('/register', register);
