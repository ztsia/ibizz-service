import dotenv from 'dotenv';
import path from 'node:path';
import { logger } from './logger';

// Load environment from current working directory (web package)
// Prioritize .env.development in development mode
// Load base .env first
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
// Then load .env.development to override in dev environments if present
dotenv.config({ path: path.resolve(process.cwd(), '.env.development') });

export const config = {
  port: Number(process.env.SERVER_PORT || 3005),
  mongodbUri:
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV === 'development'
      ? 'mongodb+srv://mongoAdmin:kDHamIB4w6hFPfft@cluster0.yiba8ky.mongodb.net/iblizztax'
      : ''),
  encryptionKey: process.env.DATA_ENCRYPTION_KEY || '',
};

if (!config.mongodbUri) {
  logger.warn(
    'MONGODB_URI not set. Please configure environment variables for production.',
  );
}
if (!config.encryptionKey) {
  logger.warn(
    'DATA_ENCRYPTION_KEY not set. AES-256 encryption requires a 32-byte key.',
  );
}
