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

// @desc    Add credit to user
// @route   POST /api/users/:id/credit/add
// @access  Private/Admin
const addCredit = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const { amount, description } = req.body;
  const userId = req.params.id;

  try {
    const user = await UserService.addCredit(userId, amount, description);
    return ApiResponse.success(res, user, 'Credit added successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Deduct credit from user
// @route   POST /api/users/:id/credit/deduct
// @access  Private/Admin
const deductCredit = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const { amount, description } = req.body;
  const userId = req.params.id;

  try {
    const user = await UserService.deductCredit(userId, amount, description);
    return ApiResponse.success(res, user, 'Credit deducted successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    if (error.message === 'Insufficient credit balance') {
      return ApiResponse.error(res, {
        code: 'INSUFFICIENT_CREDIT',
        message: 'Insufficient credit balance',
        statusCode: 400
      });
    }
    throw error;
  }
});

// @desc    Get user credit history
// @route   GET /api/users/:id/credit/history
// @access  Private/Admin or Own Profile
const getCreditHistory = ApiResponse.asyncHandler(async (req, res, next) => {
  const userId = req.params.id;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;

  // Check if user is accessing their own credit history or is admin
  if (req.user.id !== userId && req.user.role !== 'admin') {
    return ApiResponse.error(res, {
      code: 'UNAUTHORIZED_ACCESS',
      message: 'You can only access your own credit history',
      statusCode: 403
    });
  }

  try {
    const history = await UserService.getCreditHistory(userId, limit, (page - 1) * limit);
    return ApiResponse.success(res, history, 'Credit history retrieved successfully');
  } catch (error) {
    if (error.message === 'USER_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Get user credit balance
// @route   GET /api/users/:id/credit/balance
// @access  Private/Admin or Own Profile
const getCreditBalance = ApiResponse.asyncHandler(async (req, res, next) => {
  const userId = req.params.id;

  // Check if user is accessing their own credit balance or is admin
  if (req.user.id !== userId && req.user.role !== 'admin') {
    return ApiResponse.error(res, {
      code: 'UNAUTHORIZED_ACCESS',
      message: 'You can only access your own credit balance',
      statusCode: 403
    });
  }

  try {
    const balance = await UserService.getCreditBalance(userId);
    return ApiResponse.success(res, balance, 'Credit balance retrieved successfully');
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
  deleteUser,
  addCredit,
  deductCredit,
  getCreditHistory,
  getCreditBalance
};