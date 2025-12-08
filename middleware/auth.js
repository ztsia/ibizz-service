const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

const auth = async (req, res, next) => {
  try {
    // Validate JWT_SECRET is set
    if (!process.env.JWT_SECRET) {
      return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, 'Server configuration error');
    }

    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.unauthorized(res, 'No token provided, authorization denied');
    }

    const token = authHeader.replace('Bearer ', '').trim();

    if (!token) {
      return ApiResponse.unauthorized(res, 'No token provided, authorization denied');
    }

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return ApiResponse.error(res, ERROR_CODES.TOKEN_EXPIRED);
      }
      if (jwtError.name === 'JsonWebTokenError') {
        return ApiResponse.error(res, ERROR_CODES.TOKEN_INVALID);
      }
      return ApiResponse.error(res, ERROR_CODES.TOKEN_INVALID);
    }

    // Check if user exists and is active
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }

    if (!user.isActive) {
      return ApiResponse.error(res, ERROR_CODES.ACCOUNT_DISABLED);
    }

    req.user = user;
    next();
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, 'Authentication error');
  }
};

// Role-based authorization middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    const userRole = req.user.role?.toLowerCase();
    const allowedRoles = roles.map(r => r.toLowerCase());

    if (!allowedRoles.includes(userRole)) {
      return ApiResponse.forbidden(res, `User role '${userRole}' is not authorized to access this route`);
    }
    next();
  };
};

module.exports = { auth, authorize };