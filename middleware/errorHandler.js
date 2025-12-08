const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Initialize logger
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

const errorHandler = (err, req, res, next) => {
  // Log error with request ID for better tracking
  const requestId = req.requestId || req.id || 'NO-REQUEST-ID';
  logger.error(`[${requestId}] Error:`, {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Handle custom API errors with error codes
  if (err.errorCode) {
    const errorCode = Object.values(ERROR_CODES).find(code => code.code === err.errorCode);
    if (errorCode) {
      return ApiResponse.error(res, errorCode, err.message, err.details);
    }
  }

  // Handle specific error types
  let errorCode;
  let customMessage = null;
  let details = null;

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    errorCode = ERROR_CODES.RESOURCE_NOT_FOUND;
    customMessage = 'Invalid resource ID format';
  }
  // Mongoose duplicate key
  else if (err.code === 11000) {
    errorCode = ERROR_CODES.DUPLICATE_KEY_ERROR;
    const field = Object.keys(err.keyPattern)[0];
    customMessage = `${field} already exists`;
  }
  // Mongoose validation error
  else if (err.name === 'ValidationError') {
    errorCode = ERROR_CODES.VALIDATION_ERROR;
    const validationErrors = Object.values(err.errors).map(val => ({
      field: val.path,
      message: val.message,
      value: val.value
    }));
    return ApiResponse.validationError(res, validationErrors);
  }
  // JWT errors
  else if (err.name === 'JsonWebTokenError') {
    errorCode = ERROR_CODES.TOKEN_INVALID;
  }
  else if (err.name === 'TokenExpiredError') {
    errorCode = ERROR_CODES.TOKEN_EXPIRED;
  }
  // Express validation errors
  else if (err.type === 'entity.parse.failed') {
    errorCode = ERROR_CODES.INVALID_FORMAT;
    customMessage = 'Invalid JSON format';
  }
  // File upload errors
  else if (err.code === 'LIMIT_FILE_SIZE') {
    errorCode = ERROR_CODES.FILE_TOO_LARGE;
  }
  else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    errorCode = ERROR_CODES.INVALID_FILE_TYPE;
  }
  // Rate limiting errors
  else if (err.status === 429) {
    errorCode = ERROR_CODES.RATE_LIMIT_EXCEEDED;
  }
  // Default to internal server error
  else {
    errorCode = ERROR_CODES.INTERNAL_SERVER_ERROR;
    // In development, include error details
    if (process.env.NODE_ENV === 'development') {
      details = {
        originalError: err.message,
        stack: err.stack
      };
    }
  }

  return ApiResponse.error(res, errorCode, customMessage, details);
};

module.exports = errorHandler;