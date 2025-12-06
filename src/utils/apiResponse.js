const { ERROR_CODES } = require('./errorCodes');

/**
 * Standard API Response Utility
 * Provides consistent response formatting across all API endpoints
 */
class ApiResponse {
  /**
   * Send a successful response
   * @param {Object} res - Express response object
   * @param {*} data - Response data
   * @param {string} message - Success message
   * @param {number} statusCode - HTTP status code (default: 200)
   * @param {Object} meta - Additional metadata (pagination, etc.)
   */
  static success(res, data = null, message = 'Success', statusCode = 200, meta = null) {
    const response = {
      success: true,
      message,
      items: data,
      timestamp: new Date().toISOString(),
      requestId: res.locals.requestId || null
    };

    // Add metadata if provided (useful for pagination)
    if (meta) {
      response.meta = meta;
    }

    return res.status(statusCode).json(response);
  }

  /**
   * Send a created response (201)
   * @param {Object} res - Express response object
   * @param {*} data - Created resource data
   * @param {string} message - Success message
   */
  static created(res, data, message = 'Resource created successfully') {
    return this.success(res, data, message, 201);
  }

  /**
   * Send a no content response (204)
   * @param {Object} res - Express response object
   */
  static noContent(res) {
    return res.status(204).send();
  }

  /**
   * Send an error response using error code enum
   * @param {Object} res - Express response object
   * @param {Object} errorCode - Error code from ERROR_CODES enum
   * @param {string} customMessage - Custom error message (optional)
   * @param {*} details - Additional error details
   * @param {Array} errors - Validation errors array
   */
  static error(res, errorCode, customMessage = null, details = null, errors = null) {
    const response = {
      success: false,
      error: {
        code: errorCode.code,
        message: customMessage || errorCode.message,
        timestamp: new Date().toISOString(),
        requestId: res.locals.requestId || null
      }
    };

    // Add additional details if provided
    if (details) {
      response.error.details = details;
    }

    // Add validation errors if provided
    if (errors && Array.isArray(errors)) {
      response.error.errors = errors;
    }

    return res.status(errorCode.httpStatus).json(response);
  }

  /**
   * Send a validation error response
   * @param {Object} res - Express response object
   * @param {Array} errors - Array of validation errors
   * @param {string} message - Custom validation message
   */
  static validationError(res, errors, message = 'Validation failed') {
    return this.error(res, ERROR_CODES.VALIDATION_ERROR, message, null, errors);
  }

  /**
   * Send an unauthorized error response
   * @param {Object} res - Express response object
   * @param {string} message - Custom unauthorized message
   */
  static unauthorized(res, message = null) {
    return this.error(res, ERROR_CODES.UNAUTHORIZED, message);
  }

  /**
   * Send a forbidden error response
   * @param {Object} res - Express response object
   * @param {string} message - Custom forbidden message
   */
  static forbidden(res, message = null) {
    return this.error(res, ERROR_CODES.FORBIDDEN, message);
  }

  /**
   * Send a not found error response
   * @param {Object} res - Express response object
   * @param {string} resource - Resource type that was not found
   * @param {string} message - Custom not found message
   */
  static notFound(res, resource = 'Resource', message = null) {
    const defaultMessage = `${resource} not found`;
    return this.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, message || defaultMessage);
  }

  /**
   * Send a conflict error response
   * @param {Object} res - Express response object
   * @param {string} message - Custom conflict message
   */
  static conflict(res, message = null) {
    return this.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, message);
  }

  /**
   * Send an internal server error response
   * @param {Object} res - Express response object
   * @param {string} message - Custom error message
   * @param {*} details - Error details (should not expose sensitive info in production)
   */
  static internalError(res, message = null, details = null) {
    // In production, don't expose internal error details
    const errorDetails = process.env.NODE_ENV === 'production' ? null : details;
    return this.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, message, errorDetails);
  }

  /**
   * Send a paginated response
   * @param {Object} res - Express response object
   * @param {Array} data - Array of data items
   * @param {Object} pagination - Pagination information
   * @param {string} message - Success message
   */
  static paginated(res, data, pagination, message = 'Data retrieved successfully') {
    const meta = {
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        pages: Math.ceil(pagination.total / pagination.limit),
        hasNext: pagination.page < Math.ceil(pagination.total / pagination.limit),
        hasPrev: pagination.page > 1
      }
    };

    return this.success(res, data, message, 200, meta);
  }

  /**
   * Handle async route errors
   * @param {Function} fn - Async route handler function
   * @returns {Function} Express middleware function
   */
  static asyncHandler(fn) {
    return (req, res, next) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  /**
   * Create a custom error with error code
   * @param {Object} errorCode - Error code from ERROR_CODES enum
   * @param {string} customMessage - Custom error message
   * @param {*} details - Additional error details
   * @returns {Error} Custom error object
   */
  static createError(errorCode, customMessage = null, details = null) {
    const error = new Error(customMessage || errorCode.message);
    error.statusCode = errorCode.httpStatus;
    error.errorCode = errorCode.code;
    error.details = details;
    return error;
  }
}

module.exports = ApiResponse;