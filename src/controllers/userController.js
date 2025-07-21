const UserService = require('../services/userService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// @desc    Register user
// @route   POST /api/users/register
// @access  Public
const registerUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const userData = await UserService.registerUser(req.body);
    return ApiResponse.created(res, userData, 'User registered successfully');
  } catch (error) {
    if (error.message === 'EMAIL_ALREADY_EXISTS') {
      return ApiResponse.error(res, ERROR_CODES.EMAIL_ALREADY_EXISTS);
    }
    throw error;
  }
});

// @desc    Login user
// @route   POST /api/users/login
// @access  Public
const loginUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const { email, password } = req.body;

  try {
    const userData = await UserService.loginUser(email, password);
    return ApiResponse.success(res, userData, 'Login successful');
  } catch (error) {
    if (error.message === 'INVALID_CREDENTIALS') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_CREDENTIALS);
    }
    if (error.message === 'ACCOUNT_DISABLED') {
      return ApiResponse.error(res, ERROR_CODES.ACCOUNT_DISABLED);
    }
    throw error;
  }
});

// @desc    Get current user
// @route   GET /api/users/me
// @access  Private
const getMe = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const user = await UserService.getUserById(req.user.id);
    return ApiResponse.success(res, user, 'User profile retrieved successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Update user profile
// @route   PUT /api/users/me
// @access  Private
const updateProfile = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const user = await UserService.updateProfile(req.user.id, req.body);
    return ApiResponse.success(res, user, 'Profile updated successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Change password
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const { currentPassword, newPassword } = req.body;

  try {
    await UserService.changePassword(req.user.id, currentPassword, newPassword);
    return ApiResponse.success(res, null, 'Password updated successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    if (error.message === 'INVALID_CURRENT_PASSWORD') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_CURRENT_PASSWORD);
    }
    throw error;
  }
});

// @desc    Get all users (Admin only)
// @route   GET /api/users
// @access  Private/Admin
const getUsers = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    role: req.query.role,
    isActive: req.query.isActive,
    search: req.query.search
  };

  const pagination = { page, limit };

  const result = await UserService.getUsers(filters, pagination);
  
  return ApiResponse.paginated(res, result.users, result.pagination, 'Users retrieved successfully');
});

// @desc    Get single user (Admin only)
// @route   GET /api/users/:id
// @access  Private/Admin
const getUser = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const user = await UserService.getUserById(req.params.id);
    return ApiResponse.success(res, user, 'User retrieved successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Update user (Admin only)
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const user = await UserService.updateUser(req.params.id, req.body);
    return ApiResponse.success(res, user, 'User updated successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Delete user (Admin only)
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await UserService.deleteUser(req.params.id);
    return ApiResponse.success(res, null, 'User deactivated successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

module.exports = {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  changePassword,
  getUsers,
  getUser,
  updateUser,
  deleteUser
};