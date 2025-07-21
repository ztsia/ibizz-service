const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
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

  const { firstName, lastName, email, password, role, phone, address } = req.body;

  // Check if user exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return ApiResponse.error(res, ERROR_CODES.EMAIL_ALREADY_EXISTS);
  }

  // Create user
  const user = await User.create({
    firstName,
    lastName,
    email,
    password,
    role: role || 'client',
    phone,
    address
  });

  // Generate token
  const token = user.getSignedJwtToken();

  const userData = {
    user: {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role
    },
    token
  };

  return ApiResponse.created(res, userData, 'User registered successfully');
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

  // Check for user
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.INVALID_CREDENTIALS);
  }

  // Check if password matches
  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    return ApiResponse.error(res, ERROR_CODES.INVALID_CREDENTIALS);
  }

  // Check if account is active
  if (!user.isActive) {
    return ApiResponse.error(res, ERROR_CODES.ACCOUNT_DISABLED);
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // Generate token
  const token = user.getSignedJwtToken();

  const userData = {
    user: {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      lastLogin: user.lastLogin
    },
    token
  };

  return ApiResponse.success(res, userData, 'Login successful');
});

// @desc    Get current user
// @route   GET /api/users/me
// @access  Private
const getMe = ApiResponse.asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }
  
  return ApiResponse.success(res, user, 'User profile retrieved successfully');
});

// @desc    Update user profile
// @route   PUT /api/users/me
// @access  Private
const updateProfile = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const fieldsToUpdate = {
    firstName: req.body.firstName,
    lastName: req.body.lastName,
    phone: req.body.phone,
    address: req.body.address,
    dateOfBirth: req.body.dateOfBirth
  };

  // Remove undefined fields
  Object.keys(fieldsToUpdate).forEach(key => {
    if (fieldsToUpdate[key] === undefined) {
      delete fieldsToUpdate[key];
    }
  });

  const user = await User.findByIdAndUpdate(
    req.user.id,
    fieldsToUpdate,
    {
      new: true,
      runValidators: true
    }
  );

  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }

  return ApiResponse.success(res, user, 'Profile updated successfully');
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

  const user = await User.findById(req.user.id).select('+password');
  
  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }

  // Check current password
  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    return ApiResponse.error(res, ERROR_CODES.INVALID_CURRENT_PASSWORD);
  }

  user.password = newPassword;
  await user.save();

  return ApiResponse.success(res, null, 'Password updated successfully');
});

// @desc    Get all users (Admin only)
// @route   GET /api/users
// @access  Private/Admin
const getUsers = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const startIndex = (page - 1) * limit;

  // Build query
  let query = {};
  if (req.query.role) {
    query.role = req.query.role;
  }
  if (req.query.isActive !== undefined) {
    query.isActive = req.query.isActive === 'true';
  }
  if (req.query.search) {
    query.$or = [
      { firstName: { $regex: req.query.search, $options: 'i' } },
      { lastName: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const total = await User.countDocuments(query);
  const users = await User.find(query)
    .sort({ createdAt: -1 })
    .skip(startIndex)
    .limit(limit);

  const pagination = {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit)
  };

  return ApiResponse.paginated(res, users, pagination, 'Users retrieved successfully');
});

// @desc    Get single user (Admin only)
// @route   GET /api/users/:id
// @access  Private/Admin
const getUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }

  return ApiResponse.success(res, user, 'User retrieved successfully');
});

// @desc    Update user (Admin only)
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true
    }
  );

  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }

  return ApiResponse.success(res, user, 'User updated successfully');
});

// @desc    Delete user (Admin only)
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }

  // Soft delete by setting isActive to false
  user.isActive = false;
  await user.save();

  return ApiResponse.success(res, null, 'User deactivated successfully');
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