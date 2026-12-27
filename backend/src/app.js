import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { healthRouter } from './modules/health/routes/healthRoutes.js';
import { handleError } from './shared/middleware/errorMiddleware.js';
import { authRouter } from './modules/auth/routes/authRoutes.js';
import { studentProfileRouter } from './modules/profiles/routes/profileRoutes.js';

export const app = express();
app.use(cors({ origin: [env.frontendOrigin] }));
app.use(express.json());
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/student/profile', studentProfileRouter);
app.use(handleError);
