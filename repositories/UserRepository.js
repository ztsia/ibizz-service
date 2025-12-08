const BaseRepository = require('./BaseRepository');
const User = require('../models/User');

/**
 * User Repository
 * Handles all database operations for User model
 */
class UserRepository extends BaseRepository {
  constructor() {
    super(User);
  }

  /**
   * Find user by email
   * @param {string} email - User email
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} User document or null
   */
  async findByEmail(email, options = {}) {
    try {
      return await this.findOne({ email: email.toLowerCase() }, options);
    } catch (error) {
      throw new Error(`Failed to find user by email: ${error.message}`);
    }
  }

  /**
   * Find user by email with password field included
   * @param {string} email - User email
   * @returns {Promise<Object|null>} User document with password or null
   */
  async findByEmailWithPassword(email) {
    try {
      return await this.findOne(
        { email: email.toLowerCase() },
        { select: '+password' }
      );
    } catch (error) {
      throw new Error(`Failed to find user by email with password: ${error.message}`);
    }
  }

  /**
   * Find users by role
   * @param {string} role - User role (admin, tax_preparer, client)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of users
   */
  async findByRole(role, options = {}) {
    try {
      return await this.find({ role }, options);
    } catch (error) {
      throw new Error(`Failed to find users by role: ${error.message}`);
    }
  }

  /**
   * Find active users
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active users
   */
  async findActiveUsers(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Failed to find active users: ${error.message}`);
    }
  }

  /**
   * Find users with sufficient credit
   * @param {number} minAmount - Minimum credit amount
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of users with sufficient credit
   */
  async findUsersWithSufficientCredit(minAmount, options = {}) {
    try {
      return await this.find({
        creditBalance: { $gte: minAmount },
        creditStatus: 'active'
      }, options);
    } catch (error) {
      throw new Error(`Failed to find users with sufficient credit: ${error.message}`);
    }
  }

  /**
   * Find users by credit status
   * @param {string} status - Credit status (active, suspended, frozen)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of users
   */
  async findByCreditStatus(status, options = {}) {
    try {
      return await this.find({ creditStatus: status }, options);
    } catch (error) {
      throw new Error(`Failed to find users by credit status: ${error.message}`);
    }
  }

  /**
   * Find tax preparers
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax preparers
   */
  async findTaxPreparers(options = {}) {
    try {
      return await this.find(
        { role: 'tax_preparer', isActive: true },
        options
      );
    } catch (error) {
      throw new Error(`Failed to find tax preparers: ${error.message}`);
    }
  }

  /**
   * Find users by last login date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of users
   */
  async findByLastLoginRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        lastLogin: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find users by last login range: ${error.message}`);
    }
  }

  /**
   * Find users who haven't logged in for specified days
   * @param {number} days - Number of days
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of inactive users
   */
  async findInactiveUsers(days, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.find({
        $or: [
          { lastLogin: { $lt: cutoffDate } },
          { lastLogin: { $exists: false } }
        ],
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find inactive users: ${error.message}`);
    }
  }

  /**
   * Update user's last login information
   * @param {string} userId - User ID
   * @param {string} ipAddress - IP address
   * @returns {Promise<Object>} Updated user
   */
  async updateLastLogin(userId, ipAddress) {
    try {
      return await this.update(userId, {
        lastLogin: new Date(),
        lastLoginIP: ipAddress
      });
    } catch (error) {
      throw new Error(`Failed to update last login: ${error.message}`);
    }
  }

  /**
   * Update user credit balance
   * @param {string} userId - User ID
   * @param {number} amount - Amount to add/subtract
   * @param {string} operation - 'add' or 'subtract'
   * @returns {Promise<Object>} Updated user
   */
  async updateCreditBalance(userId, amount, operation = 'add') {
    try {
      const user = await this.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      if (operation === 'add') {
        await user.addCredit(amount);
      } else if (operation === 'subtract') {
        await user.deductCredit(amount);
      } else {
        throw new Error('Invalid operation. Use "add" or "subtract"');
      }

      return user;
    } catch (error) {
      throw new Error(`Failed to update credit balance: ${error.message}`);
    }
  }

  /**
   * Suspend user credit
   * @param {string} userId - User ID
   * @param {string} reason - Reason for suspension
   * @returns {Promise<Object>} Updated user
   */
  async suspendCredit(userId, reason = 'Credit suspended') {
    try {
      const user = await this.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      await user.suspendCredit(reason);
      return user;
    } catch (error) {
      throw new Error(`Failed to suspend credit: ${error.message}`);
    }
  }

  /**
   * Activate user credit
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated user
   */
  async activateCredit(userId) {
    try {
      return await this.update(userId, {
        creditStatus: 'active',
        lastCreditUpdate: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to activate credit: ${error.message}`);
    }
  }

  /**
   * Search users by name or email
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching users
   */
  async searchUsers(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { $expr: {
            $regexMatch: {
              input: { $concat: ['$firstName', ' ', '$lastName'] },
              regex: searchTerm,
              options: 'i'
            }
          }}
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to search users: ${error.message}`);
    }
  }

  /**
   * Get user statistics
   * @returns {Promise<Object>} User statistics
   */
  async getUserStats() {
    try {
      const stats = await this.aggregate([
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            activeUsers: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            adminUsers: {
              $sum: { $cond: [{ $eq: ['$role', 'admin'] }, 1, 0] }
            },
            taxPreparers: {
              $sum: { $cond: [{ $eq: ['$role', 'tax_preparer'] }, 1, 0] }
            },
            clients: {
              $sum: { $cond: [{ $eq: ['$role', 'client'] }, 1, 0] }
            },
            totalCreditBalance: { $sum: '$creditBalance' },
            avgCreditBalance: { $avg: '$creditBalance' }
          }
        }
      ]);

      return stats[0] || {
        totalUsers: 0,
        activeUsers: 0,
        adminUsers: 0,
        taxPreparers: 0,
        clients: 0,
        totalCreditBalance: 0,
        avgCreditBalance: 0
      };
    } catch (error) {
      throw new Error(`Failed to get user statistics: ${error.message}`);
    }
  }

  /**
   * Get users with low credit balance
   * @param {number} threshold - Credit threshold
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of users with low credit
   */
  async findUsersWithLowCredit(threshold = 10, options = {}) {
    try {
      return await this.find({
        creditBalance: { $lt: threshold },
        creditStatus: 'active',
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find users with low credit: ${error.message}`);
    }
  }
}

module.exports = UserRepository;