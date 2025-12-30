const User = require('../models/User');
const UserCreditHistory = require('../models/UserCreditHistory');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { ERROR_CODES } = require('../utils/errorCodes');

class UserService {
  /**
   * Format user object for API response
   * Maps _id to id and removes __v for frontend consumption
   */
  static _formatUser(user) {
    if (!user) return user;
    const { _id, __v, ...rest } = user;
    return { id: _id?.toString() || user.id, ...rest };
  }

  /**
   * Format array of users for API response
   */
  static _formatUsers(users) {
    return users.map(user => this._formatUser(user));
  }
  /**
   * Register a new user
   */
  static async registerUser(userData) {
    const { name, email, password, role, phone, address } = userData;

    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new Error('EMAIL_ALREADY_EXISTS');
    }

    // Create user
    const user = await User.create({
      name,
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
        name: user.name,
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
    // Check for user - select both password fields for authentication
    const user = await User.findOne({ email }).select('+password +legacyPasswordHash');
    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Use matchPassword which handles both bcrypt and legacy SHA-256 with salt
    const authenticated = await user.matchPassword(password);
    if (!authenticated) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Check if account is active
    if (!user.isActive) {
      throw new Error('ACCOUNT_DISABLED');
    }

    await User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } });

    // Generate token
    const token = user.getSignedJwtToken();

    const userResponse = {
      user: {
        id: user._id,
        name: user.name,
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
    // Use lean() for read-only operations unless we need Mongoose document methods
    const user = await User.findById(userId).lean();

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return this._formatUser(user);
  }

  /**
   * Update user profile
   */
  static async updateProfile(userId, updateData) {
    const fieldsToUpdate = {
      name: updateData.name,
      phone: updateData.phone,
      dateOfBirth: updateData.dateOfBirth,
      // Nested address updates
      'address.address1': updateData.address?.address1,
      'address.address2': updateData.address?.address2,
      'address.address3': updateData.address?.address3,
      'address.city': updateData.address?.city,
      'address.state': updateData.address?.state,
      'address.zipCode': updateData.address?.zipCode,
      // Tax profile fields
      taxAgentNo: updateData.taxAgentNo,
      taxAgentNric: updateData.taxAgentNric,
      position: updateData.position,
      tin: updateData.tin,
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
    const user = await User.findById(userId).select('+password +legacyPasswordHash');

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Verify current password using matchPassword (handles both bcrypt and legacy)
    const ok = await user.matchPassword(currentPassword);
    if (!ok) {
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
        { name: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } }
      ];
    }

    // Use Promise.all for parallel execution and lean() for better performance
    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query)
        .sort({ createdAt: -1 })
        .skip(startIndex)
        .limit(limit)
        .lean() // Use lean() for read-only operations
    ]);

    const paginationResult = {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    };

    return { users: this._formatUsers(users), pagination: paginationResult };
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
    // Check if user exists (use lean for read-only check)
    const user = await User.findById(userId).select('_id').lean();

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
    // Select only needed fields for better performance
    const user = await User.findById(userId)
      .select('creditBalance creditStatus lastCreditUpdate')
      .lean();

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Calculate available credit (user.getAvailableCredit() logic)
    const availableCredit = user.creditStatus === 'active' ? user.creditBalance : 0;

    return {
      creditBalance: user.creditBalance,
      creditStatus: user.creditStatus,
      availableCredit: availableCredit,
      lastCreditUpdate: user.lastCreditUpdate
    };
  }
}

module.exports = UserService;
