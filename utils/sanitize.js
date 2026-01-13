/**
 * Input sanitization utilities to prevent XSS and injection attacks
 */

/**
 * Sanitize string input by removing potentially dangerous characters
 * @param {string} input - Input string to sanitize
 * @returns {string} Sanitized string
 */
function sanitizeString(input) {
  if (typeof input !== 'string') {
    return input;
  }

  // Remove HTML tags and encode special characters
  return input
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/[<>]/g, '') // Remove remaining angle brackets
    .trim();
}

/**
 * Sanitize object recursively
 * @param {*} obj - Object to sanitize
 * @param {number} depth - Current depth (prevent infinite recursion)
 * @param {string[]} skipKeys - Array of keys to skip sanitization (e.g., ['html'] for PDF generation)
 * @returns {*} Sanitized object
 */
function sanitizeObject(obj, depth = 0, skipKeys = []) {
  if (depth > 10) {
    return obj; // Prevent deep recursion
  }

  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === 'string') {
    return sanitizeString(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, depth + 1, skipKeys));
  }

  if (typeof obj === 'object') {
    const sanitized = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        // Skip sanitization for specific keys (e.g., 'html' for PDF generation)
        if (skipKeys.includes(key)) {
          sanitized[key] = obj[key]; // Keep as-is without sanitization
        } else {
          // Sanitize key as well
          const sanitizedKey = sanitizeString(key);
          sanitized[sanitizedKey] = sanitizeObject(obj[key], depth + 1, skipKeys);
        }
      }
    }
    return sanitized;
  }

  return obj;
}

/**
 * Sanitize MongoDB query to prevent NoSQL injection
 * @param {Object} query - MongoDB query object
 * @returns {Object} Sanitized query
 */
function sanitizeMongoQuery(query) {
  if (!query || typeof query !== 'object') {
    return {};
  }

  const sanitized = {};

  for (const key in query) {
    if (Object.prototype.hasOwnProperty.call(query, key)) {
      const value = query[key];

      // Prevent MongoDB operators in user input
      if (key.startsWith('$')) {
        continue; // Skip MongoDB operators from user input
      }

      if (typeof value === 'string') {
        // Prevent NoSQL injection patterns
        if (value.includes('$') || value.includes('{') || value.includes('}')) {
          sanitized[key] = sanitizeString(value);
        } else {
          sanitized[key] = value;
        }
      } else if (typeof value === 'object' && value !== null) {
        // Recursively sanitize nested objects
        sanitized[key] = sanitizeMongoQuery(value);
      } else {
        sanitized[key] = value;
      }
    }
  }

  return sanitized;
}

/**
 * Validate and sanitize email address
 * @param {string} email - Email to validate
 * @returns {string|null} Sanitized email or null if invalid
 */
function sanitizeEmail(email) {
  if (typeof email !== 'string') {
    return null;
  }

  const sanitized = email.toLowerCase().trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(sanitized)) {
    return null;
  }

  return sanitized;
}

/**
 * Sanitize file name to prevent path traversal
 * @param {string} filename - File name to sanitize
 * @returns {string} Sanitized file name
 */
function sanitizeFilename(filename) {
  if (typeof filename !== 'string') {
    return '';
  }

  return filename
    .replace(/[^a-zA-Z0-9._-]/g, '') // Remove special characters
    .replace(/\.\./g, '') // Remove path traversal attempts
    .substring(0, 255); // Limit length
}

module.exports = {
  sanitizeString,
  sanitizeObject,
  sanitizeMongoQuery,
  sanitizeEmail,
  sanitizeFilename
};

