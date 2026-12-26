import mongoose, { type ConnectOptions } from 'mongoose';
import { env } from './env.js';

export async function connectDatabase(options?: ConnectOptions): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required in the backend environment.');
  }

  await mongoose.connect(env.mongodbUri, options);
}
