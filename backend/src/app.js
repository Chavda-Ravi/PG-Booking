import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.js';
import { registrationRouter } from './routes/registration.js';
import { authRouter } from './routes/auth.js';
import { studentProfileRouter } from './routes/student-profile.js';

export const app = express();
app.use(cors({ origin: [env.frontendOrigin] }));
app.use(express.json());
app.use('/api/health', healthRouter);
app.use('/api/auth', registrationRouter);
app.use('/api/auth', authRouter);
app.use('/api/student/profile', studentProfileRouter);

const handleJsonErrors = (error, _request, response, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    response.status(400).json({ message: 'Request body must contain valid JSON.' });
    return;
  }
  next(error);
};
app.use(handleJsonErrors);
