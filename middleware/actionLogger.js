const UserActionLog = require('../models/UserActionLog');
const jwt = require('jsonwebtoken');

// Helper function to determine action type from HTTP method and endpoint
const getActionType = (method, endpoint) => {
  const lowerMethod = method.toLowerCase();
  
  if (lowerMethod === 'post') return 'CREATE';
  if (lowerMethod === 'get') return 'READ';
  if (lowerMethod === 'put' || lowerMethod === 'patch') return 'UPDATE';
  if (lowerMethod === 'delete') return 'DELETE';
  
  return 'READ'; // default
};

// Helper function to extract resource type from endpoint
const getResourceType = (endpoint) => {
  const path = endpoint.toLowerCase();
  
  if (path.includes('/users') || path.includes('/user')) return 'user';
  if (path.includes('/clients') || path.includes('/client')) return 'client';
  
  return 'unknown';
};

// Helper function to extract resource ID from endpoint
const getResourceId = (endpoint) => {
  const matches = endpoint.match(/\/([a-fA-F0-9]{24})(?:\/|$)/);
  return matches ? matches[1] : null;
};

// Helper function to get resource name from request body or response
const getResourceName = (resource, reqBody, resBody) => {
  if (resource === 'client') {
    return reqBody?.name || resBody?.name || reqBody?.firstName || resBody?.firstName;
  }
  if (resource === 'user') {
    return reqBody?.username || resBody?.username || reqBody?.email || resBody?.email;
  }
  return null;
};

// Middleware to log user actions
const actionLogger = async (req, res, next) => {
  // Skip logging for certain endpoints
  const skipEndpoints = ['/health', '/docs', '/swagger'];
  if (skipEndpoints.some(endpoint => req.path.includes(endpoint))) {
    return next();
  }

  // Store original response methods
  const originalSend = res.send;
  const originalJson = res.json;
  
  let responseBody = null;
  let statusCode = null;

  // Override res.send to capture response
  res.send = function(body) {
    responseBody = body;
    statusCode = res.statusCode;
    return originalSend.call(this, body);
  };

  // Override res.json to capture response
  res.json = function(body) {
    responseBody = body;
    statusCode = res.statusCode;
    return originalJson.call(this, body);
  };

  // Continue with the request
  next();

  // Log the action after response is sent
  res.on('finish', async () => {
    try {
      // Only log successful requests (2xx status codes)
      if (statusCode < 200 || statusCode >= 300) {
        return;
      }

      // Extract user info from JWT token
      let userId = null;
      let username = null;
      
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const token = authHeader.substring(7);
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          userId = decoded.id || decoded.userId;
          username = decoded.username || decoded.email || 'Unknown User';
        } catch (jwtError) {
          // If JWT verification fails, skip logging
          return;
        }
      } else {
        // No JWT token, skip logging
        return;
      }

      // Determine action details
      const action = getActionType(req.method, req.path);
      const resource = getResourceType(req.path);
      const resourceId = getResourceId(req.path);
      const resourceName = getResourceName(resource, req.body, responseBody);

      // Prepare log data
      const logData = {
        userId,
        username,
        action,
        resource,
        resourceId,
        method: req.method,
        endpoint: req.path,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.get('User-Agent'),
        details: {
          metadata: {
            query: req.query,
            params: req.params,
            statusCode
          }
        }
      };

      // Add old/new data for updates
      if (action === 'UPDATE' && req.body) {
        logData.details.newData = req.body;
        // Note: oldData would need to be fetched before the update in the controller
      }

      if (action === 'CREATE' && (req.body || responseBody)) {
        logData.details.newData = req.body || responseBody;
      }

      // Generate human-readable description
      logData.description = UserActionLog.generateDescription(
        action,
        resource,
        username,
        {
          resourceName,
          oldData: logData.details.oldData,
          newData: logData.details.newData
        }
      );

      // Create the log entry
      await UserActionLog.createLog(logData);
      
    } catch (error) {
      // Use logger if available, fallback to console
      const logError = (typeof require !== 'undefined') ? 
        (() => {
          try {
            const loggerModule = require('../logger.js');
            return loggerModule.logger || loggerModule.default?.logger || console;
          } catch (e) {
            return console;
          }
        })() : console;
      logError.error('Error logging user action:', error);
      // Don't throw error to avoid affecting the main request
    }
  });
};

module.exports = actionLogger;