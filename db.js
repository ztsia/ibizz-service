import mongoose from 'mongoose';
import { logger } from './logger.js';
import { config } from './config.js';

let isConnected = false;

export async function connectWithRetry(maxRetries = 10) {
  const baseDelay = 500; // ms
  const maxDelay = 10_000; // ms

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      await mongoose.connect(config.mongodbUri, {
        maxPoolSize: 20,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45_000,
        dbName: 'iblizztax',
      });
      isConnected = true;
      logger.info('MongoDB connected.');
      break;
    } catch (error) {
      const delay = Math.min(maxDelay, baseDelay * 2 ** attempt);
      logger.warn(
        `MongoDB connection failed (attempt ${attempt + 1}): ${
          error?.message
        }. Retrying in ${delay}ms`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  if (!isConnected) {
    throw new Error('Unable to connect to MongoDB after retries');
  }
}

export function getConnection() {
  return mongoose.connection;
}

export async function disconnect() {
  try {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('MongoDB disconnected.');
  } catch (error) {
    logger.error('MongoDB disconnect error', { error });
  }
}


