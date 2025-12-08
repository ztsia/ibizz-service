const crypto = require('crypto');

/**
 * Middleware to generate unique request IDs for tracking and debugging
 * Adds a unique requestId to res.locals for use in API responses
 */
const requestId = (req, res, next) => {
  // Check if request ID is already provided in headers
  const existingRequestId = req.headers['x-request-id'] || req.headers['request-id'];
  
  // Generate a new request ID if not provided
  const requestId = existingRequestId || crypto.randomUUID();
  
  // Store in res.locals for use in responses
  res.locals.requestId = requestId;
  
  // Add to response headers for client tracking
  res.setHeader('X-Request-ID', requestId);
  
  // Add to request object for use in controllers
  req.requestId = requestId;
  
  next();
};

module.exports = requestId;