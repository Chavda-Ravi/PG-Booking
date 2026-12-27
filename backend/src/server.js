import { app } from './app.js';
import { env, jwtConfig } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { ensureUserIndexes } from './modules/users/repositories/accountRepository.js';
import mongoose from 'mongoose';

async function startServer() {
  try {
    jwtConfig();
  } catch {
    console.error('JWT configuration is invalid. Check JWT_SECRET and JWT_EXPIRES_IN_SECONDS.');
    process.exitCode = 1;
    return;
  }
  try {
    await connectDatabase();
    await ensureUserIndexes();
  } catch {
    console.error('Database initialization failed. Check MongoDB access and the user email index.');
    await mongoose.disconnect();
    process.exitCode = 1;
    return;
  }

  app.listen(env.port, () => {
    console.log(`PG Booking API listening on port ${env.port}`);
  });
}

void startServer();
