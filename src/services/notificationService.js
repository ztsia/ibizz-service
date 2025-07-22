const UserNotification = require('../models/UserNotification');
const User = require('../models/User');

/**
 * Simple Notification Service
 */
class NotificationService {
  /**
   * Create a new notification
   */
  static async createNotification(notificationData) {
    const userExists = await User.findById(notificationData.userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    return await UserNotification.create(notificationData);
  }

  /**
   * Get user notifications with pagination
   */
  static async getUserNotifications(userId, options = {}) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    const { page = 1, limit = 20, isRead } = options;
    const query = { userId };
    if (isRead !== undefined) query.isRead = isRead;

    const skip = (page - 1) * limit;
    const [notifications, totalCount] = await Promise.all([
      UserNotification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      UserNotification.countDocuments(query)
    ]);

    return {
      notifications,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
        hasNext: page < Math.ceil(totalCount / limit),
        hasPrev: page > 1
      }
    };
  }

  /**
   * Get notification by ID
   */
  static async getNotificationById(notificationId, userId) {
    const notification = await UserNotification.findOne({
      _id: notificationId,
      userId
    });

    if (!notification) {
      throw new Error('NOTIFICATION_NOT_FOUND');
    }

    return notification;
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId, userId) {
    const notification = await UserNotification.findOneAndUpdate(
      { _id: notificationId, userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );

    if (!notification) {
      throw new Error('NOTIFICATION_NOT_FOUND');
    }

    return notification;
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(userId) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    return await UserNotification.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
  }

  /**
   * Get unread notification count
   */
  static async getUnreadCount(userId) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    return await UserNotification.countDocuments({ userId, isRead: false });
  }

  /**
   * Delete a notification
   */
  static async deleteNotification(notificationId, userId) {
    const result = await UserNotification.findOneAndDelete({
      _id: notificationId,
      userId
    });

    if (!result) {
      throw new Error('NOTIFICATION_NOT_FOUND');
    }

    return true;
  }

  /**
   * Delete all notifications for a user
   */
  static async deleteAllNotifications(userId) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    return await UserNotification.deleteMany({ userId });
  }

  /**
   * Create notifications for multiple users
   */
  static async createBulkNotifications(userIds, notificationData) {
    const notifications = userIds.map(userId => ({
      ...notificationData,
      userId
    }));

    return await UserNotification.insertMany(notifications);
  }
}

module.exports = NotificationService;