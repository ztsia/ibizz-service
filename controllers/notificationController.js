const NotificationService = require('../services/notificationService');
const { validationResult } = require('express-validator');

/**
 * Enhanced Notification Controller
 */
class NotificationController {
  /**
   * Get user notifications
   */
  static async getNotifications(req, res) {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20, isRead, notificationType, category, priority } = req.query;

      const options = {
        page: parseInt(page),
        limit: Math.min(parseInt(limit), 50),
        ...(isRead !== undefined && { isRead: isRead === 'true' }),
        ...(notificationType && { notificationType }),
        ...(category && { category }),
        ...(priority && { priority })
      };

      const result = await NotificationService.getUserNotifications(userId, options);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Get notifications error:', error);
      
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to retrieve notifications'
      });
    }
  }

  /**
   * Get notification by ID
   */
  static async getNotificationById(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const notification = await NotificationService.getNotificationById(id, userId);

      res.status(200).json({
        success: true,
        data: notification
      });
    } catch (error) {
      console.error('Get notification by ID error:', error);
      
      if (error.message === 'NOTIFICATION_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to retrieve notification'
      });
    }
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const notification = await NotificationService.markAsRead(id, userId);

      res.status(200).json({
        success: true,
        data: notification
      });
    } catch (error) {
      console.error('Mark as read error:', error);
      
      if (error.message === 'NOTIFICATION_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to mark notification as read'
      });
    }
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(req, res) {
    try {
      const userId = req.user.id;
      const result = await NotificationService.markAllAsRead(userId);

      res.status(200).json({
        success: true,
        data: { modifiedCount: result.modifiedCount }
      });
    } catch (error) {
      console.error('Mark all as read error:', error);
      
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to mark all notifications as read'
      });
    }
  }

  /**
   * Get unread notification count
   */
  static async getUnreadCount(req, res) {
    try {
      const userId = req.user.id;
      const count = await NotificationService.getUnreadCount(userId);

      res.status(200).json({
        success: true,
        data: { unreadCount: count }
      });
    } catch (error) {
      console.error('Get unread count error:', error);
      
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to get unread count'
      });
    }
  }

  /**
   * Delete notification
   */
  static async deleteNotification(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      await NotificationService.deleteNotification(id, userId);

      res.status(200).json({
        success: true,
        message: 'Notification deleted successfully'
      });
    } catch (error) {
      console.error('Delete notification error:', error);
      
      if (error.message === 'NOTIFICATION_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to delete notification'
      });
    }
  }

  /**
   * Delete all notifications
   */
  static async deleteAllNotifications(req, res) {
    try {
      const userId = req.user.id;
      const result = await NotificationService.deleteAllNotifications(userId);

      res.status(200).json({
        success: true,
        data: { deletedCount: result.deletedCount }
      });
    } catch (error) {
      console.error('Delete all notifications error:', error);
      
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to delete all notifications'
      });
    }
  }

  /**
   * Create notification (Admin only)
   */
  static async createNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const notification = await NotificationService.createNotification(req.body);

      res.status(201).json({
        success: true,
        data: notification
      });
    } catch (error) {
      console.error('Create notification error:', error);
      
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to create notification'
      });
    }
  }

  /**
   * Create bulk notifications (Admin only)
   */
  static async createBulkNotifications(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { userIds, ...notificationData } = req.body;
      const notifications = await NotificationService.createBulkNotifications(userIds, notificationData);

      res.status(201).json({
        success: true,
        data: { createdCount: notifications.length }
      });
    } catch (error) {
      console.error('Create bulk notifications error:', error);

      res.status(500).json({
        success: false,
        message: 'Failed to create bulk notifications'
      });
    }
  }

  /**
   * Create notification for current user (for background tasks)
   * Allows users to create notifications for themselves
   */
  static async createSelfNotification(req, res) {
    try {
      const userId = req.user.id;
      const { title, message, notificationType, category, priority, relatedEntity, content, sourceId, customData } = req.body;

      // Validation
      if (!title || !message) {
        return res.status(400).json({
          success: false,
          message: 'Title and message are required'
        });
      }

      // Ensure user can only create notifications for themselves
      const notification = await NotificationService.createBackgroundTaskNotification({
        userId,
        title: title.trim(),
        message: message.trim(),
        notificationType: notificationType || 'system',
        category: category || 'info',
        priority: priority || 'medium',
        relatedEntity,
        content,
        sourceId: sourceId || 'background-task',
        customData
      });

      res.status(201).json({
        success: true,
        data: notification
      });
    } catch (error) {
      console.error('Create self notification error:', error);
      
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to create notification'
      });
    }
  }
}



module.exports = NotificationController;