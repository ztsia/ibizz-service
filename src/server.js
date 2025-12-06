const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const errorHandler = require('../middleware/errorHandler');
const notFound = require('../middleware/notFound');
const ApiResponse = require('../utils/apiResponse');

console.log('🚀 Starting iBizzTax server...');

const app = express();
const PORT = process.env.PORT || 3000;

console.log('✅ Express app created, PORT:', PORT);



// Middleware
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

console.log('✅ Middleware configured');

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
    'formCRoutes': '/api/form-c',
    'eInvoiceRoutes': '/api/e-invoices',
    'taxFilingRoutes': '/api/tax-filings'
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

  routeFiles.forEach(file => {
    try {
      const routePath = getRoutePath(file);
      const routeModule = require(path.join(routesPath, file));
      
      app.use(routePath, routeModule);
      console.log(`✅ Routes loaded: ${routePath} (from ${file})`);
      loadedCount++;
    } catch (error) {
      console.error(`❌ Error loading routes from ${file}:`, error.message);
      errorCount++;
    }
  });

  console.log(`\n📊 Route loading summary: ${loadedCount} loaded, ${errorCount} errors`);
  console.log('✅ All routes configured');
}

// Load all routes dynamically
loadRoutes();

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

console.log('✅ Error handling configured');

// MongoDB connection
console.log('🔗 Setting up MongoDB connection...');
console.log('MongoDB URI:', process.env.MONGODB_URI ? 'Set' : 'Not set');

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/iblizztax', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ Connected to MongoDB successfully');
  
  app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`🌐 Health check: http://localhost:${PORT}/health`);
    console.log('🎯 Ready for 100% API success rate testing!');
  });
})
.catch((error) => {
  console.error('❌ MongoDB connection error:', error);
  
  // Start server without MongoDB for testing
  console.log('⚠️ Starting server without MongoDB...');
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT} (no DB)`);
    console.log(`🌐 Health check: http://localhost:${PORT}/health`);
    console.log('🎯 Ready for API testing!');
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  
  mongoose.connection.close(() => {
    console.log('MongoDB connection closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  
  mongoose.connection.close(() => {
    console.log('MongoDB connection closed');
    process.exit(0);
  });
});

module.exports = app;
