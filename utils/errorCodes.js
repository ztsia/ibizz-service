/**
 * Error codes enum for consistent error handling across the API
 */
const ERROR_CODES = {
  // Authentication & Authorization Errors (1000-1099)
  UNAUTHORIZED: {
    code: 1001,
    message: 'Authentication required',
    httpStatus: 401
  },
  ACCESS_DENIED: {
    code: 1002,
    message: 'Access denied to this resource',
    httpStatus: 403
  },
  INVALID_CREDENTIALS: {
    code: 1003,
    message: 'Invalid credentials provided',
    httpStatus: 401
  },
  TOKEN_EXPIRED: {
    code: 1004,
    message: 'Authentication token has expired',
    httpStatus: 401
  },
  TOKEN_INVALID: {
    code: 1005,
    message: 'Invalid authentication token',
    httpStatus: 401
  },
  FORBIDDEN: {
    code: 1006,
    message: 'Insufficient permissions to access this resource',
    httpStatus: 403
  },
  ACCOUNT_DISABLED: {
    code: 1007,
    message: 'Account has been disabled',
    httpStatus: 403
  },

  // Validation Errors (1100-1199)
  BAD_REQUEST: {
    code: 1100,
    message: 'Bad request',
    httpStatus: 400
  },
  VALIDATION_ERROR: {
    code: 1101,
    message: 'Validation failed',
    httpStatus: 400
  },
  REQUIRED_FIELD_MISSING: {
    code: 1102,
    message: 'Required field is missing',
    httpStatus: 400
  },
  INVALID_FORMAT: {
    code: 1103,
    message: 'Invalid data format',
    httpStatus: 400
  },
  INVALID_EMAIL: {
    code: 1104,
    message: 'Invalid email format',
    httpStatus: 400
  },
  PASSWORD_TOO_WEAK: {
    code: 1105,
    message: 'Password does not meet security requirements',
    httpStatus: 400
  },
  INVALID_PHONE: {
    code: 1106,
    message: 'Invalid phone number format',
    httpStatus: 400
  },
  INVALID_CURRENT_PASSWORD: {
    code: 1107,
    message: 'Current password is incorrect',
    httpStatus: 400
  },

  // Resource Errors (1200-1299)
  RESOURCE_NOT_FOUND: {
    code: 1201,
    message: 'Requested resource not found',
    httpStatus: 404
  },
  USER_NOT_FOUND: {
    code: 1202,
    message: 'User not found',
    httpStatus: 404
  },
  CLIENT_NOT_FOUND: {
    code: 1203,
    message: 'Client not found',
    httpStatus: 404
  },
  DOCUMENT_NOT_FOUND: {
    code: 1204,
    message: 'Document not found',
    httpStatus: 404
  },
  ROUTE_NOT_FOUND: {
    code: 1205,
    message: 'Route not found',
    httpStatus: 404
  },
  RESOURCE_ALREADY_EXISTS: {
    code: 1206,
    message: 'Resource already exists',
    httpStatus: 409
  },
  EMAIL_ALREADY_EXISTS: {
    code: 1207,
    message: 'Email address is already registered',
    httpStatus: 409
  },
  USERNAME_ALREADY_EXISTS: {
    code: 1208,
    message: 'Username is already taken',
    httpStatus: 409
  },
  DOCUMENT_NOT_DELETED: {
    code: 1209,
    message: 'Document is not in deleted state',
    httpStatus: 400
  },

  // Business Logic Errors (1300-1399)
  OPERATION_NOT_ALLOWED: {
    code: 1301,
    message: 'Operation not allowed',
    httpStatus: 400
  },
  INSUFFICIENT_PERMISSIONS: {
    code: 1302,
    message: 'Insufficient permissions for this operation',
    httpStatus: 403
  },
  RESOURCE_IN_USE: {
    code: 1303,
    message: 'Resource is currently in use and cannot be modified',
    httpStatus: 409
  },
  INVALID_STATE: {
    code: 1304,
    message: 'Resource is in an invalid state for this operation',
    httpStatus: 409
  },
  LIMIT_EXCEEDED: {
    code: 1305,
    message: 'Operation limit exceeded',
    httpStatus: 429
  },

  // File & Upload Errors (1400-1499)
  FILE_TOO_LARGE: {
    code: 1401,
    message: 'File size exceeds maximum allowed limit',
    httpStatus: 413
  },
  INVALID_FILE_TYPE: {
    code: 1402,
    message: 'Invalid file type',
    httpStatus: 400
  },
  FILE_UPLOAD_FAILED: {
    code: 1403,
    message: 'File upload failed',
    httpStatus: 500
  },
  FILE_NOT_FOUND: {
    code: 1404,
    message: 'File not found',
    httpStatus: 404
  },

  // Database Errors (1500-1599)
  DATABASE_ERROR: {
    code: 1501,
    message: 'Database operation failed',
    httpStatus: 500
  },
  CONNECTION_ERROR: {
    code: 1502,
    message: 'Database connection error',
    httpStatus: 500
  },
  DUPLICATE_KEY_ERROR: {
    code: 1503,
    message: 'Duplicate key constraint violation',
    httpStatus: 409
  },
  TRANSACTION_FAILED: {
    code: 1504,
    message: 'Database transaction failed',
    httpStatus: 500
  },

  // External Service Errors (1600-1699)
  EXTERNAL_SERVICE_ERROR: {
    code: 1601,
    message: 'External service error',
    httpStatus: 502
  },
  SERVICE_UNAVAILABLE: {
    code: 1602,
    message: 'Service temporarily unavailable',
    httpStatus: 503
  },
  TIMEOUT_ERROR: {
    code: 1603,
    message: 'Request timeout',
    httpStatus: 408
  },

  // General Server Errors (1700-1799)
  INTERNAL_SERVER_ERROR: {
    code: 1701,
    message: 'Internal server error',
    httpStatus: 500
  },
  NOT_IMPLEMENTED: {
    code: 1702,
    message: 'Feature not implemented',
    httpStatus: 501
  },
  MAINTENANCE_MODE: {
    code: 1703,
    message: 'Service is under maintenance',
    httpStatus: 503
  },

  // Rate Limiting Errors (1800-1899)
  RATE_LIMIT_EXCEEDED: {
    code: 1801,
    message: 'Rate limit exceeded',
    httpStatus: 429
  },
  TOO_MANY_REQUESTS: {
    code: 1802,
    message: 'Too many requests',
    httpStatus: 429
  }
};

/**
 * Get error by code
 * @param {number} code - Error code
 * @returns {Object|null} Error object or null if not found
 */
const getErrorByCode = (code) => {
  return Object.values(ERROR_CODES).find(error => error.code === code) || null;
};

/**
 * Get all error codes as an array
 * @returns {Array} Array of all error codes
 */
const getAllErrorCodes = () => {
  return Object.values(ERROR_CODES).map(error => ({
    code: error.code,
    message: error.message,
    httpStatus: error.httpStatus
  }));
};

module.exports = {
  ERROR_CODES,
  getErrorByCode,
  getAllErrorCodes
};