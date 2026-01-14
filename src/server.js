const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const errorHandler = require('../middleware/errorHandler');
const notFound = require('../middleware/notFound');
const sanitizeInput = require('../middleware/sanitize');
const ApiResponse = require('../utils/apiResponse');
const NotificationSchedulerService = require('../services/notificationSchedulerService');

// Initialize logger - handle both ES6 and CommonJS
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

// Configuration from environment variables
const config = {
  port: Number(process.env.SERVER_PORT || process.env.PORT || 3005),
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbOptions: {
    maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE || 10),
    minPoolSize: Number(process.env.MONGODB_MIN_POOL_SIZE || 2),
    serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT || 5000),
    socketTimeoutMS: Number(process.env.MONGODB_SOCKET_TIMEOUT || 45000),
    connectTimeoutMS: Number(process.env.MONGODB_CONNECT_TIMEOUT || 10000),
  },
  corsOrigin: process.env.CORS_ORIGIN || '*',
  trustProxy: process.env.TRUST_PROXY === 'true',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 100),
};

// Validate required environment variables
if (!config.mongodbUri && process.env.NODE_ENV === 'production') {
  logger.error('❌ MONGODB_URI is required in production');
  process.exit(1);
}

// JWT_SECRET validation - required in all environments
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    logger.error('❌ JWT_SECRET is required in production');
    process.exit(1);
  } else {
    // Development fallback - generate a random secret if not set
    const crypto = require('crypto');
    process.env.JWT_SECRET = crypto.randomBytes(64).toString('hex');
    logger.warn('⚠️  ⚠️  ⚠️  CRITICAL WARNING ⚠️  ⚠️  ⚠️');
    logger.warn('⚠️  JWT_SECRET not set. Generated a temporary secret for development.');
    logger.warn('⚠️  WARNING: This will cause ALL existing tokens to become INVALID on service restart!');
    logger.warn('⚠️  Please set JWT_SECRET in your .env file to prevent token invalidation on restart.');
    logger.warn('⚠️  Example: JWT_SECRET=your-super-secret-jwt-key-here');
    logger.warn('⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️  ⚠️');
  }
}

logger.info('🚀 Starting iBizzTax server...');

const app = express();
const PORT = config.port;

logger.info(`✅ Express app created, PORT: ${PORT}`);

// Trust proxy if configured
if (config.trustProxy) {
  app.set('trust proxy', 1);
}

// Security middleware - Helmet with custom configuration
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false, // Adjust based on your needs
}));

// CORS configuration
const corsOptions = {
  origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(','),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'x-user-roles'],
};

app.use(cors(corsOptions));

// Compression middleware
app.use(compression());

// Logging middleware - use winston logger in production, morgan in development
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined', {
    stream: {
      write: (message) => logger.info(message.trim())
    }
  }));
} else {
  app.use(morgan('dev'));
}

// Body parsing middleware with size limits
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    try {
      JSON.parse(buf);
    } catch (e) {
      res.status(400).json({ success: false, error: 'Invalid JSON payload' });
      throw new Error('Invalid JSON');
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Input sanitization middleware (after body parsing)
app.use(sanitizeInput);




logger.info('✅ Middleware configured');

// Health check endpoint
app.get('/health', (req, res) => {
  const healthData = {
    status: 'OK',
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    version: process.env.npm_package_version || '1.0.0'
  };

  ApiResponse.success(res, healthData, 'Service is healthy');
});

console.log('✅ Health endpoint configured');

// Dynamic route loading function
function loadRoutes() {
  const routesPath = path.join(__dirname, '../routes');
  const routeFiles = fs.readdirSync(routesPath).filter(file =>
    file.endsWith('.js') && file.includes('Routes')
  );

  // Special route path mappings for exceptions
  const routePathMappings = {
    'clientDocumentRoutes': '/api/documents',
    'notificationRoutes': '/api/notifications',
    'formCRoutes': '/api/form-c',
    'formRoutes': '/api/forms',
    'eInvoiceRoutes': '/api/e-invoices',
    'taxFilingRoutes': '/api/tax-filings',
    'clientRoutes': '/api/clients',
    'aiAnalysisRoutes': '/api/ai/analysis',
    'aiDocumentRoutes': '/api/ai/documents',
    'worksheetRoutes': '/api/worksheets',
    'worksheetPdfRoutes': '/api/worksheets/pdf',
    'aiProxyRoutes': '/api/ai', // Proxy route for AI service - must be loaded after other AI routes
    'dueDatesRoutes': '/api/due-dates', // Due dates management routes
    'taxRuleDocumentRoutes': '/api/tax-rule-documents' // Tax rule documents RAG routes
  };

  // Convert camelCase to kebab-case
  function camelToKebab(str) {
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .toLowerCase();
  }

  // Generate route path from filename
  function getRoutePath(filename) {
    // Remove .js extension
    const routeName = filename.replace('.js', '');

    // Check for special mappings first
    if (routePathMappings[routeName]) {
      return routePathMappings[routeName];
    }

    // Remove 'Routes' suffix
    const baseName = routeName.replace(/Routes?$/i, '');

    // Convert to kebab-case and add /api/ prefix
    return `/api/${camelToKebab(baseName)}`;
  }

  let loadedCount = 0;
  let errorCount = 0;

  // Separate proxy routes to load them last (so they don't override specific routes)
  const proxyRoutes = ['aiProxyRoutes'];
  const regularRoutes = routeFiles.filter(file => !proxyRoutes.includes(file.replace('.js', '')));
  const proxyRouteFiles = routeFiles.filter(file => proxyRoutes.includes(file.replace('.js', '')));

  // Load regular routes first
  regularRoutes.forEach(file => {
    try {
      const routePath = getRoutePath(file);
      const routeModule = require(path.join(routesPath, file));

      app.use(routePath, routeModule);
      logger.info(`✅ Routes loaded: ${routePath} (from ${file})`);
      loadedCount++;
    } catch (error) {
      logger.error(`❌ Error loading routes from ${file}:`, error.message);
      errorCount++;
    }
  });

  // Load proxy routes last (they act as catch-all for unmatched routes)
  proxyRouteFiles.forEach(file => {
    try {
      const routePath = getRoutePath(file);
      const routeModule = require(path.join(routesPath, file));

      app.use(routePath, routeModule);
      logger.info(`✅ Proxy routes loaded: ${routePath} (from ${file})`);
      loadedCount++;
    } catch (error) {
      logger.error(`❌ Error loading proxy routes from ${file}:`, error.message);
      errorCount++;
    }
  });

  logger.info(`\n📊 Route loading summary: ${loadedCount} loaded, ${errorCount} errors`);
  logger.info('✅ All routes configured');
}

// Load all routes dynamically
loadRoutes();

// Additional route for /api/chat to proxy to AI service
// This allows frontend to call /api/chat through the main service
// The route is added here after other routes to avoid conflicts
const axios = require('axios');
const { auth } = require('../middleware/auth');

app.post('/api/chat', auth, async (req, res) => {
  try {
    const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';
    const token = req.header('Authorization');

    const aiRequest = axios.create({
      baseURL: AI_SERVICE_URL,
      timeout: 300000, // 5 minutes
      headers: {
        'Authorization': token,
        'Content-Type': req.headers['content-type'] || 'application/json',
        'X-User-Id': req.user?.id,
        'X-Request-ID': req.headers['x-request-id'] || `req-${Date.now()}`
      }
    });

    const { stream } = req.body;

    // Handle SSE streaming
    if (stream === true) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      try {
        const response = await aiRequest.post('/api/chat', req.body, {
          responseType: 'stream',
          headers: {
            ...aiRequest.defaults.headers,
            'Accept': 'text/event-stream',
          }
        });

        response.data.pipe(res);

        response.data.on('error', (error) => {
          if (!res.headersSent) {
            res.write(`data: ${JSON.stringify({ error: error.message, isComplete: true })}\n\n`);
          }
          if (!res.writableEnded) {
            res.end();
          }
        });

        req.on('close', () => {
          if (response.data && !response.data.destroyed) {
            response.data.destroy();
          }
        });
      } catch (streamError) {
        if (!res.headersSent) {
          res.write(`data: ${JSON.stringify({ error: streamError.message, isComplete: true })}\n\n`);
        }
        if (!res.writableEnded) {
          res.end();
        }
      }
      return;
    }

    // Regular non-streaming response
    const response = await aiRequest.post('/api/chat', req.body);

    // Transform response to match expected format
    if (response.data && response.data.data) {
      return ApiResponse.success(res, response.data.data, response.data.message);
    }
    return ApiResponse.success(res, response.data, 'Chat response received');
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    } else if (error.request) {
      return ApiResponse.error(res, 'AI_SERVICE_UNAVAILABLE', 'AI service is not available');
    } else {
      return ApiResponse.error(res, 'INTERNAL_SERVER_ERROR', error.message);
    }
  }
});

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

logger.info('✅ Error handling configured');

// MongoDB connection with proper error handling
logger.info('🔗 Setting up MongoDB connection...');

if (!config.mongodbUri) {
  logger.error('❌ MONGODB_URI is not configured');
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
  logger.warn('⚠️ Starting server without MongoDB (development mode only)');
  startServer();
} else {
  const mongooseOptions = {
    ...config.mongodbOptions,
    useNewUrlParser: true,
    useUnifiedTopology: true,
  };

  mongoose.connect(config.mongodbUri, mongooseOptions)
    .then(() => {
      logger.info('✅ Connected to MongoDB successfully');
      startServer();
    })
    .catch((error) => {
      logger.error('❌ MongoDB connection error:', error);

      if (process.env.NODE_ENV === 'production') {
        logger.error('❌ Cannot start server without database connection in production');
        process.exit(1);
      }

      // Only allow starting without DB in development
      logger.warn('⚠️ Starting server without MongoDB (development mode only)');
      startServer();
    });
}

// MongoDB connection event handlers
mongoose.connection.on('error', (err) => {
  logger.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  logger.info('MongoDB reconnected');
});

let server;

function startServer() {
  server = app.listen(PORT, () => {
    logger.info(`🚀 Server is running on port ${PORT}`);
    logger.info(`🌐 Health check: http://localhost:${PORT}/health`);
    logger.info(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);

    // Start notification scheduler for due date reminders
    try {
      NotificationSchedulerService.startScheduler();
      logger.info('📬 Notification scheduler started');
    } catch (schedulerError) {
      logger.error('Failed to start notification scheduler:', schedulerError);
    }

    logger.info('🎯 Server ready!');
  });
}

// Graceful shutdown
const gracefulShutdown = (signal) => {
  logger.info(`${signal} received, shutting down gracefully`);

  if (server) {
    server.close(() => {
      logger.info('HTTP server closed');

      if (mongoose.connection.readyState === 1) {
        mongoose.connection.close(false, () => {
          logger.info('MongoDB connection closed');
          process.exit(0);
        });
      } else {
        process.exit(0);
      }
    });
  } else {
    // Server not started yet, just close DB connection
    if (mongoose.connection.readyState === 1) {
      mongoose.connection.close(false, () => {
        logger.info('MongoDB connection closed');
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  }

  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Promise Rejection:', err);
  if (process.env.NODE_ENV === 'production') {
    gracefulShutdown('unhandledRejection');
  }
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  gracefulShutdown('uncaughtException');
});

module.exports = app;
