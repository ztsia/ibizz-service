const User = require('../models/User');
const UserCreditHistory = require('../models/UserCreditHistory');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { ERROR_CODES } = require('../utils/errorCodes');

class UserService {
  /**
   * Register a new user
   */
  static async registerUser(userData) {
    const { firstName, lastName, email, password, role, phone, address } = userData;

    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new Error('EMAIL_ALREADY_EXISTS');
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

    const userResponse = {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      },
      token
    };

    return userResponse;
  }

  /**
   * Login user
   */
  static async loginUser(email, password) {
    // Check for user
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Check if account is active
    if (!user.isActive) {
      throw new Error('ACCOUNT_DISABLED');
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = user.getSignedJwtToken();

    const userResponse = {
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

    return userResponse;
  }

  /**
   * Get user by ID
   */
  static async getUserById(userId) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }
    
    return user;
  }

  /**
   * Update user profile
   */
  static async updateProfile(userId, updateData) {
    const fieldsToUpdate = {
      firstName: updateData.firstName,
      lastName: updateData.lastName,
      phone: updateData.phone,
      address: updateData.address,
      dateOfBirth: updateData.dateOfBirth
    };

    // Remove undefined fields
    Object.keys(fieldsToUpdate).forEach(key => {
      if (fieldsToUpdate[key] === undefined) {
        delete fieldsToUpdate[key];
      }
    });

    const user = await User.findByIdAndUpdate(
      userId,
      fieldsToUpdate,
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return user;
  }

  /**
   * Change user password
   */
  static async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+password');
    
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Check current password
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      throw new Error('INVALID_CURRENT_PASSWORD');
    }

    user.password = newPassword;
    await user.save();

    return true;
  }

  /**
   * Get all users with filtering and pagination (Admin only)
   */
  static async getUsers(filters, pagination) {
    const { page, limit } = pagination;
    const startIndex = (page - 1) * limit;

    // Build query
    let query = {};
    if (filters.role) {
      query.role = filters.role;
    }
    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive === 'true';
    }
    if (filters.search) {
      query.$or = [
        { firstName: { $regex: filters.search, $options: 'i' } },
        { lastName: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } }
      ];
    }

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);

    const paginationResult = {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    };

    return { users, pagination: paginationResult };
  }

  /**
   * Update user (Admin only)
   */
  static async updateUser(userId, updateData) {
    const user = await User.findByIdAndUpdate(
      userId,
      updateData,
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return user;
  }

  /**
   * Delete (deactivate) user (Admin only)
   */
  static async deleteUser(userId) {
    const user = await User.findById(userId);

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Soft delete by setting isActive to false
    user.isActive = false;
    await user.save();

    return user;
  }

  /**
   * Add credit to user
   */
  static async addCredit(userId, amount, description = 'Credit addition') {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    await user.addCredit(amount, description);
    return user;
  }

  /**
   * Deduct credit from user
   */
  static async deductCredit(userId, amount, description = 'Credit deduction') {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    await user.deductCredit(amount, description);
    return user;
  }

  /**
   * Get user credit history
   */
  static async getCreditHistory(userId, limit = 20, skip = 0) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    const history = await UserCreditHistory.getUserHistory(userId, limit, skip);
    return history;
  }

  /**
   * Get user credit balance
   */
  static async getCreditBalance(userId) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return {
      creditBalance: user.creditBalance,
      creditStatus: user.creditStatus,
      availableCredit: user.getAvailableCredit(),
      lastCreditUpdate: user.lastCreditUpdate
    };
  }
}

module.exports = UserService;