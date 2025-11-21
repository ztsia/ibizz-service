const BaseRepository = require('./BaseRepository');
const WorkflowNotification = require('../models/WorkflowNotification');

/**
 * Workflow Notification Repository
 * Handles all database operations for WorkflowNotification model
 */
class WorkflowNotificationRepository extends BaseRepository {
  constructor() {
    super(WorkflowNotification);
  }

  /**
   * Find workflow notifications by workflow instance ID
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
   */
  async findByWorkflowInstanceId(workflowInstanceId, options = {}) {
    try {
      return await this.find({ workflowInstanceId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow notifications by workflow instance ID: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications by step execution ID
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
   */
  async findByStepExecutionId(stepExecutionId, options = {}) {
    try {
      return await this.find({ stepExecutionId }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow notifications by step execution ID: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow notifications by user ID: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications by notification type
   * @param {string} notificationType - Notification type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
   */
  async findByNotificationType(notificationType, options = {}) {
    try {
      return await this.find({ notificationType }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow notifications by notification type: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications by priority
   * @param {string} priority - Priority (low, medium, high, urgent)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
   */
  async findByPriority(priority, options = {}) {
    try {
      return await this.find({ priority }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow notifications by priority: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications by status
   * @param {string} status - Status (pending, sent, delivered, read, dismissed)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow notifications by status: ${error.message}`);
    }
  }

  /**
   * Find pending workflow notifications
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending workflow notifications
   */
  async findPendingNotifications(options = {}) {
    try {
      return await this.find({ status: 'pending' }, {
        sort: { scheduledAt: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find pending workflow notifications: ${error.message}`);
    }
  }

  /**
   * Find unread workflow notifications for user
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of unread workflow notifications
   */
  async findUnreadNotificationsForUser(userId, options = {}) {
    try {
      return await this.find({
        userId,
        status: { $in: ['sent', 'delivered'] },
        readAt: { $exists: false }
      }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find unread workflow notifications for user: ${error.message}`);
    }
  }

  /**
   * Find high priority workflow notifications
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of high priority workflow notifications
   */
  async findHighPriorityNotifications(options = {}) {
    try {
      return await this.find({
        priority: { $in: ['high', 'urgent'] }
      }, {
        sort: { priority: -1, createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find high priority workflow notifications: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications scheduled for delivery
   * @param {Date} beforeDate - Find notifications scheduled before this date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications ready for delivery
   */
  async findScheduledForDelivery(beforeDate = new Date(), options = {}) {
    try {
      return await this.find({
        status: 'pending',
        scheduledAt: { $lte: beforeDate }
      }, {
        sort: { scheduledAt: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow notifications scheduled for delivery: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow notifications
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
      throw new Error(`Failed to find workflow notifications by date range: ${error.message}`);
    }
  }

  /**
   * Find recent workflow notifications
   * @param {number} hours - Hours to look back (default: 24)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent workflow notifications
   */
  async findRecentNotifications(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        createdAt: { $gte: cutoffDate }
      }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find recent workflow notifications: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications for step assignments
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of step assignment notifications
   */
  async findStepAssignmentNotifications(userId, options = {}) {
    try {
      return await this.find({
        userId,
        notificationType: 'step_assigned'
      }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find step assignment notifications: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications for approval requests
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of approval request notifications
   */
  async findApprovalRequestNotifications(userId, options = {}) {
    try {
      return await this.find({
        userId,
        notificationType: 'approval_required'
      }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find approval request notifications: ${error.message}`);
    }
  }

  /**
   * Find workflow notifications for deadline alerts
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of deadline alert notifications
   */
  async findDeadlineAlertNotifications(userId, options = {}) {
    try {
      return await this.find({
        userId,
        notificationType: 'deadline_approaching'
      }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find deadline alert notifications: ${error.message}`);
    }
  }

  /**
   * Get notification statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Notification statistics
   */
  async getNotificationStatistics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalNotifications: { $sum: 1 },
            pendingNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            },
            sentNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] }
            },
            deliveredNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] }
            },
            readNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'read'] }, 1, 0] }
            },
            dismissedNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'dismissed'] }, 1, 0] }
            },
            urgentNotifications: {
              $sum: { $cond: [{ $eq: ['$priority', 'urgent'] }, 1, 0] }
            },
            highPriorityNotifications: {
              $sum: { $cond: [{ $eq: ['$priority', 'high'] }, 1, 0] }
            },
            averageDeliveryTime: {
              $avg: {
                $cond: [
                  { $ne: ['$sentAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$sentAt', '$scheduledAt'] },
                      1000 * 60 // Convert to minutes
                    ]
                  },
                  null
                ]
              }
            },
            averageReadTime: {
              $avg: {
                $cond: [
                  { $ne: ['$readAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$readAt', '$sentAt'] },
                      1000 * 60 // Convert to minutes
                    ]
                  },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            deliveryRate: {
              $divide: ['$deliveredNotifications', '$totalNotifications']
            },
            readRate: {
              $divide: ['$readNotifications', '$totalNotifications']
            }
          }
        }
      ]);
      
      return result[0] || {
        totalNotifications: 0,
        pendingNotifications: 0,
        sentNotifications: 0,
        deliveredNotifications: 0,
        readNotifications: 0,
        dismissedNotifications: 0,
        urgentNotifications: 0,
        highPriorityNotifications: 0,
        averageDeliveryTime: 0,
        averageReadTime: 0,
        deliveryRate: 0,
        readRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get notification statistics: ${error.message}`);
    }
  }

  /**
   * Get notification type statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of notification type statistics
   */
  async getNotificationTypeStatistics(startDate, endDate) {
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
          $group: {
            _id: '$notificationType',
            totalCount: { $sum: 1 },
            readCount: {
              $sum: { $cond: [{ $eq: ['$status', 'read'] }, 1, 0] }
            },
            dismissedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'dismissed'] }, 1, 0] }
            },
            averageReadTime: {
              $avg: {
                $cond: [
                  { $ne: ['$readAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$readAt', '$sentAt'] },
                      1000 * 60 // Convert to minutes
                    ]
                  },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            readRate: {
              $divide: ['$readCount', '$totalCount']
            },
            dismissalRate: {
              $divide: ['$dismissedCount', '$totalCount']
            }
          }
        },
        { $sort: { totalCount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get notification type statistics: ${error.message}`);
    }
  }

  /**
   * Get user notification summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User notification summary
   */
  async getUserNotificationSummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            userId: mongoose.Types.ObjectId(userId),
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalNotifications: { $sum: 1 },
            unreadNotifications: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['sent', 'delivered']] },
                      { $eq: ['$readAt', null] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            readNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'read'] }, 1, 0] }
            },
            dismissedNotifications: {
              $sum: { $cond: [{ $eq: ['$status', 'dismissed'] }, 1, 0] }
            },
            urgentNotifications: {
              $sum: { $cond: [{ $eq: ['$priority', 'urgent'] }, 1, 0] }
            },
            notificationTypes: { $addToSet: '$notificationType' },
            averageReadTime: {
              $avg: {
                $cond: [
                  { $ne: ['$readAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$readAt', '$sentAt'] },
                      1000 * 60 // Convert to minutes
                    ]
                  },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            readRate: {
              $divide: ['$readNotifications', '$totalNotifications']
            }
          }
        }
      ]);
      
      return result[0] || {
        totalNotifications: 0,
        unreadNotifications: 0,
        readNotifications: 0,
        dismissedNotifications: 0,
        urgentNotifications: 0,
        notificationTypes: [],
        averageReadTime: 0,
        readRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get user notification summary: ${error.message}`);
    }
  }

  /**
   * Mark notification as read
   * @param {string} id - Notification ID
   * @returns {Promise<Object>} Updated notification
   */
  async markAsRead(id) {
    try {
      return await this.update(id, {
        status: 'read',
        readAt: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to mark notification as read: ${error.message}`);
    }
  }

  /**
   * Mark notification as dismissed
   * @param {string} id - Notification ID
   * @returns {Promise<Object>} Updated notification
   */
  async markAsDismissed(id) {
    try {
      return await this.update(id, {
        status: 'dismissed'
      });
    } catch (error) {
      throw new Error(`Failed to mark notification as dismissed: ${error.message}`);
    }
  }

  /**
   * Mark all user notifications as read
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Update result
   */
  async markAllAsReadForUser(userId) {
    try {
      return await this.updateMany(
        {
          userId,
          status: { $in: ['sent', 'delivered'] },
          readAt: { $exists: false }
        },
        {
          status: 'read',
          readAt: new Date()
        }
      );
    } catch (error) {
      throw new Error(`Failed to mark all notifications as read for user: ${error.message}`);
    }
  }
}

module.exports = WorkflowNotificationRepository;