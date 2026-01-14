const { sanitizeObject, sanitizeMongoQuery } = require('../utils/sanitize');

/**
 * Middleware to sanitize request body, query, and params
 * Skips 'html' field to preserve HTML content for PDF generation
 */
const sanitizeInput = (req, res, next) => {
  // Sanitize request body, but skip 'html' field (needed for PDF generation)
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body, 0, ['html']);
  }

  // Sanitize query parameters (prevent NoSQL injection)
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeMongoQuery(req.query);
  }

  // Sanitize route parameters
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }

  next();
};

module.exports = sanitizeInput;

