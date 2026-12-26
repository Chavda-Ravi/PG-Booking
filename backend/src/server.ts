import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
  } catch {
    console.error('MongoDB connection failed. Check MONGODB_URI and database access.');
    process.exitCode = 1;
    return;
  }

  app.listen(env.port, () => {
    console.log(`PG Booking API listening on port ${env.port}`);
  });
}

void startServer();
