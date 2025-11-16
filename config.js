import dotenv from 'dotenv';
import path from 'node:path';
import { logger } from './logger.js';

// Load environment from current working directory
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.development') });

export const config = {
  port: Number(process.env.SERVER_PORT || 3005),
  mongodbUri:
    'mongodb+srv://mongoAdmin:kDHamIB4w6hFPfft@cluster0.yiba8ky.mongodb.net/iblizztax',
  encryptionKey: process.env.DATA_ENCRYPTION_KEY || '',
};

if (!config.mongodbUri) {
  logger.warn(
    'MONGODB_URI not set. Please configure environment variables for production.',
  );
}


