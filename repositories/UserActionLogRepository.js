const BaseRepository = require('./BaseRepository');
const UserActionLog = require('../models/UserActionLog');

/**
 * User Action Log Repository
 * Handles all database operations for UserActionLog model
 */
class UserActionLogRepository extends BaseRepository {
  constructor() {
    super(UserActionLog);
  }

  /**
   * Find action logs by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of action logs
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find action logs by user ID: ${error.message}`);
    }
  }

  /**
   * Find action logs by action type
   * @param {string} action - Action type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of action logs
   */
  async findByAction(action, options = {}) {
    try {
      return await this.find({ action }, options);
    } catch (error) {
      throw new Error(`Failed to find action logs by action: ${error.message}`);
    }
  }

  /**
   * Find action logs by resource
   * @param {string} resource - Resource type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of action logs
   */
  async findByResource(resource, options = {}) {
    try {
      return await this.find({ resource }, options);
    } catch (error) {
      throw new Error(`Failed to find action logs by resource: ${error.message}`);
    }
  }

  /**
   * Find action logs by IP address
   * @param {string} ipAddress - IP address
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of action logs
   */
  async findByIpAddress(ipAddress, options = {}) {
    try {
      return await this.find({ ipAddress }, options);
    } catch (error) {
      throw new Error(`Failed to find action logs by IP address: ${error.message}`);
    }
  }

  /**
   * Find action logs by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of action logs
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find action logs by date range: ${error.message}`);
    }
  }

  /**
   * Get user activity statistics
   * @param {string} userId - User ID (optional)
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Object>} Activity statistics
   */
  async getActivityStats(userId = null, startDate = null, endDate = null) {
    try {
      const matchStage = {};
      
      if (userId) {
        matchStage.userId = userId;
      }
      
      if (startDate && endDate) {
        matchStage.createdAt = {
          $gte: startDate,
          $lte: endDate
        };
      }

      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalActions: { $sum: 1 },
            uniqueUsers: { $addToSet: '$userId' },
            uniqueResources: { $addToSet: '$resource' },
            uniqueActions: { $addToSet: '$action' },
            uniqueIPs: { $addToSet: '$ipAddress' }
          }
        },
        {
          $project: {
            totalActions: 1,
            uniqueUsersCount: { $size: '$uniqueUsers' },
            uniqueResourcesCount: { $size: '$uniqueResources' },
            uniqueActionsCount: { $size: '$uniqueActions' },
            uniqueIPsCount: { $size: '$uniqueIPs' }
          }
        }
      ]);

      return stats[0] || {
        totalActions: 0,
        uniqueUsersCount: 0,
        uniqueResourcesCount: 0,
        uniqueActionsCount: 0,
        uniqueIPsCount: 0
      };
    } catch (error) {
      throw new Error(`Failed to get activity statistics: ${error.message}`);
    }
  }

  /**
   * Log user action
   * @param {string} userId - User ID
   * @param {string} action - Action performed
   * @param {string} resource - Resource affected
   * @param {Object} details - Action details
   * @param {string} ipAddress - IP address
   * @param {string} userAgent - User agent
   * @returns {Promise<Object>} Created action log
   */
  async logAction(userId, action, resource, details = {}, ipAddress = '', userAgent = '') {
    try {
      return await this.create({
        userId,
        action,
        resource,
        details,
        ipAddress,
        userAgent
      });
    } catch (error) {
      throw new Error(`Failed to log action: ${error.message}`);
    }
  }

  /**
   * Delete old action logs
   * @param {number} days - Number of days to keep logs
   * @returns {Promise<Object>} Delete result
   */
  async deleteOldLogs(days = 90) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.deleteMany({
        createdAt: { $lt: cutoffDate }
      });
    } catch (error) {
      throw new Error(`Failed to delete old logs: ${error.message}`);
    }
  }
}

module.exports = UserActionLogRepository;