const BaseRepository = require('./BaseRepository');
const Notification = require('../models/Notification');

/**
 * Repository for Notification model
 * Handles CRUD operations and business logic for notifications
 */
class NotificationRepository extends BaseRepository {
  constructor() {
    super(Notification);
  }

  /**
   * Find notifications by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of notifications
   */
  async findByUser(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Error finding notifications by user: ${error.message}`);
    }
  }

  /**
   * Find notifications by type
   * @param {string} notificationType - Notification type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of notifications
   */
  async findByType(notificationType, options = {}) {
    try {
      return await this.find({ notificationType }, options);
    } catch (error) {
      throw new Error(`Error finding notifications by type: ${error.message}`);
    }
  }

  /**
   * Find notifications by category
   * @param {string} category - Notification category
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of notifications
   */
  async findByCategory(category, options = {}) {
    try {
      return await this.find({ category }, options);
    } catch (error) {
      throw new Error(`Error finding notifications by category: ${error.message}`);
    }
  }

  /**
   * Find notifications by priority
   * @param {string} priority - Notification priority
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of notifications
   */
  async findByPriority(priority, options = {}) {
    try {
      return await this.find({ priority }, options);
    } catch (error) {
      throw new Error(`Error finding notifications by priority: ${error.message}`);
    }
  }

  /**
   * Find unread notifications for a user
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of unread notifications
   */
  async findUnreadByUser(userId, options = {}) {
    try {
      return await this.find({
        userId: this.toObjectId(userId),
        'channels.inApp.read': false,
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Error finding unread notifications: ${error.message}`);
    }
  }

  /**
   * Find read notifications for a user
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of read notifications
   */
  async findReadByUser(userId, options = {}) {
    try {
      return await this.find({
        userId: this.toObjectId(userId),
        'channels.inApp.read': true,
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Error finding read notifications: ${error.message}`);
    }
  }

  /**
   * Find active notifications
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active notifications
   */
  async findActive(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Error finding active notifications: ${error.message}`);
    }
  }

  /**
   * Find notifications by delivery status
   * @param {string} channel - Delivery channel
   * @param {string} status - Delivery status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of notifications
   */
  async findByDeliveryStatus(channel, status, options = {}) {
    try {
      return await this.find({
        [`channels.${channel}.status`]: status
      }, options);
    } catch (error) {
      throw new Error(`Error finding notifications by delivery status: ${error.message}`);
    }
  }

  /**
   * Find scheduled notifications
   * @param {Date} scheduledBefore - Find notifications scheduled before this date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of scheduled notifications
   */
  async findScheduled(scheduledBefore = new Date(), options = {}) {
    try {
      return await this.find({
        'lifecycle.scheduledAt': { $lte: scheduledBefore },
        'lifecycle.sentAt': { $exists: false }
      }, options);
    } catch (error) {
      throw new Error(`Error finding scheduled notifications: ${error.message}`);
    }
  }

  /**
   * Find expired notifications
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of expired notifications
   */
  async findExpired(options = {}) {
    try {
      const now = new Date();
      return await this.find({
        'lifecycle.expiresAt': { $lt: now },
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Error finding expired notifications: ${error.message}`);
    }
  }

  /**
   * Count unread notifications for a user
   * @param {string} userId - User ID
   * @returns {Promise<number>} Count of unread notifications
   */
  async countUnreadByUser(userId) {
    try {
      return await this.count({
        userId: this.toObjectId(userId),
        'channels.inApp.read': false,
        isActive: true
      });
    } catch (error) {
      throw new Error(`Error counting unread notifications: ${error.message}`);
    }
  }

  /**
   * Mark notification as read
   * @param {string} id - Notification ID
   * @param {string} userId - User ID (for security)
   * @returns {Promise<Object>} Updated notification
   */
  async markAsRead(id, userId) {
    try {
      return await this.model.findOneAndUpdate(
        {
          _id: this.toObjectId(id),
          userId: this.toObjectId(userId)
        },
        {
          $set: {
            'channels.inApp.read': true,
            'channels.inApp.readAt': new Date()
          }
        },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Error marking notification as read: ${error.message}`);
    }
  }

  /**
   * Mark all notifications as read for a user
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Update result
   */
  async markAllAsReadByUser(userId) {
    try {
      return await this.updateMany(
        {
          userId: this.toObjectId(userId),
          'channels.inApp.read': false,
          isActive: true
        },
        {
          $set: {
            'channels.inApp.read': true,
            'channels.inApp.readAt': new Date()
          }
        }
      );
    } catch (error) {
      throw new Error(`Error marking all notifications as read: ${error.message}`);
    }
  }

  /**
   * Update delivery status for a channel
   * @param {string} id - Notification ID
   * @param {string} channel - Delivery channel
   * @param {string} status - Delivery status
   * @param {Date} deliveredAt - Delivery date
   * @returns {Promise<Object>} Updated notification
   */
  async updateDeliveryStatus(id, channel, status, deliveredAt = new Date()) {
    try {
      const updateData = {
        [`channels.${channel}.status`]: status
      };
      
      if (status === 'delivered') {
        updateData[`channels.${channel}.deliveredAt`] = deliveredAt;
      }
      
      return await this.update(id, updateData);
    } catch (error) {
      throw new Error(`Error updating delivery status: ${error.message}`);
    }
  }

  /**
   * Update notification lifecycle
   * @param {string} id - Notification ID
   * @param {Object} lifecycleData - Lifecycle data
   * @returns {Promise<Object>} Updated notification
   */
  async updateLifecycle(id, lifecycleData) {
    try {
      const updateData = {};
      
      Object.keys(lifecycleData).forEach(key => {
        updateData[`lifecycle.${key}`] = lifecycleData[key];
      });
      
      return await this.update(id, updateData);
    } catch (error) {
      throw new Error(`Error updating notification lifecycle: ${error.message}`);
    }
  }

  /**
   * Get notification statistics by type
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Notification statistics
   */
  async getNotificationStatsByType(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$notificationType',
            count: { $sum: 1 },
            readCount: {
              $sum: { $cond: [{ $eq: ['$channels.inApp.read', true] }, 1, 0] }
            },
            unreadCount: {
              $sum: { $cond: [{ $eq: ['$channels.inApp.read', false] }, 1, 0] }
            },
            activeCount: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting notification statistics: ${error.message}`);
    }
  }

  /**
   * Get notification statistics by priority
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Notification statistics by priority
   */
  async getNotificationStatsByPriority(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$priority',
            count: { $sum: 1 },
            readCount: {
              $sum: { $cond: [{ $eq: ['$channels.inApp.read', true] }, 1, 0] }
            },
            avgReadTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$channels.inApp.readAt', null] }, { $ne: ['$createdAt', null] }] },
                  { $subtract: ['$channels.inApp.readAt', '$createdAt'] },
                  null
                ]
              }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting notification statistics by priority: ${error.message}`);
    }
  }

  /**
   * Get delivery statistics by channel
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Delivery statistics
   */
  async getDeliveryStatsByChannel(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $project: {
            channels: { $objectToArray: '$channels' }
          }
        },
        { $unwind: '$channels' },
        {
          $group: {
            _id: '$channels.k',
            totalSent: {
              $sum: { $cond: [{ $eq: ['$channels.v.enabled', true] }, 1, 0] }
            },
            delivered: {
              $sum: { $cond: [{ $eq: ['$channels.v.status', 'delivered'] }, 1, 0] }
            },
            failed: {
              $sum: { $cond: [{ $eq: ['$channels.v.status', 'failed'] }, 1, 0] }
            },
            pending: {
              $sum: { $cond: [{ $eq: ['$channels.v.status', 'pending'] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            deliveryRate: {
              $cond: [
                { $gt: ['$totalSent', 0] },
                { $multiply: [{ $divide: ['$delivered', '$totalSent'] }, 100] },
                0
              ]
            }
          }
        },
        { $sort: { totalSent: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting delivery statistics: ${error.message}`);
    }
  }

  /**
   * Clean up expired notifications
   * @returns {Promise<Object>} Cleanup result
   */
  async cleanupExpired() {
    try {
      const now = new Date();
      return await this.updateMany(
        {
          'lifecycle.expiresAt': { $lt: now },
          isActive: true
        },
        {
          $set: { isActive: false }
        }
      );
    } catch (error) {
      throw new Error(`Error cleaning up expired notifications: ${error.message}`);
    }
  }

  /**
   * Find notifications for bulk operations
   * @param {Array} userIds - Array of user IDs
   * @param {Object} criteria - Additional criteria
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of notifications
   */
  async findForBulkOperation(userIds, criteria = {}, options = {}) {
    try {
      const query = {
        userId: { $in: userIds.map(id => this.toObjectId(id)) },
        ...criteria
      };
      
      return await this.find(query, options);
    } catch (error) {
      throw new Error(`Error finding notifications for bulk operation: ${error.message}`);
    }
  }

  /**
   * Get recent notifications for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of notifications to return
   * @returns {Promise<Array>} Array of recent notifications
   */
  async findRecentByUser(userId, limit = 20) {
    try {
      return await this.find(
        {
          userId: this.toObjectId(userId),
          isActive: true
        },
        {
          limit,
          sort: { createdAt: -1 }
        }
      );
    } catch (error) {
      throw new Error(`Error finding recent notifications: ${error.message}`);
    }
  }

  /**
   * Archive old notifications
   * @param {number} daysOld - Number of days old
   * @returns {Promise<Object>} Archive result
   */
  async archiveOldNotifications(daysOld = 90) {
    try {
      const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000));
      
      return await this.updateMany(
        {
          createdAt: { $lte: cutoffDate },
          isActive: true
        },
        {
          $set: { isActive: false }
        }
      );
    } catch (error) {
      throw new Error(`Error archiving old notifications: ${error.message}`);
    }
  }
}

module.exports = NotificationRepository;