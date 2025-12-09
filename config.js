import dotenv from 'dotenv';
import path from 'node:path';
import { logger } from './logger.js';

// Load environment from current working directory
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.development') });

// Validate required environment variables
const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET'
];

const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  logger.error(`Missing required environment variables: ${missingVars.join(', ')}`);
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
}

export const config = {
  port: Number(process.env.SERVER_PORT || process.env.PORT || 3005),
  mongodbUri: process.env.MONGODB_URI || '',
  encryptionKey: process.env.DATA_ENCRYPTION_KEY || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpire: process.env.JWT_EXPIRE || '7d',
  nodeEnv: process.env.NODE_ENV || 'development',
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 12),
  // Rate limiting
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000), // 15 minutes
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 100), // 100 requests per window
  // MongoDB connection options
  mongodbOptions: {
    maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE || 10),
    minPoolSize: Number(process.env.MONGODB_MIN_POOL_SIZE || 2),
    serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT || 5000),
    socketTimeoutMS: Number(process.env.MONGODB_SOCKET_TIMEOUT || 45000),
    connectTimeoutMS: Number(process.env.MONGODB_CONNECT_TIMEOUT || 10000),
  },
  // Security
  corsOrigin: process.env.CORS_ORIGIN || '*',
  trustProxy: process.env.TRUST_PROXY === 'true',
};

if (!config.mongodbUri) {
  logger.warn(
    'MONGODB_URI not set. Please configure environment variables for production.',
  );
}

if (!config.jwtSecret && process.env.NODE_ENV === 'production') {
  logger.error('JWT_SECRET is required in production environment');
  process.exit(1);
}


