import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { handleError, handleNotFound } from './middleware/errors.js';
import { healthRouter } from './routes/health.js';
import { registrationRouter } from './routes/registration.js';
import { authRouter } from './routes/auth.js';
import { studentProfileRouter } from './routes/student-profile.js';
import { ownerProfileRouter } from './routes/owner-profile.js';

export const app = express();
app.use(cors({ origin: [env.frontendOrigin] }));
app.use(express.json());
app.use('/api/health', healthRouter);
app.use('/api/auth', registrationRouter);
app.use('/api/auth', authRouter);
app.use('/api/student/profile', studentProfileRouter);
app.use('/api/owner/profile', ownerProfileRouter);

app.use(handleNotFound);
app.use(handleError);
