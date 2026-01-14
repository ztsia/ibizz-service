const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Enhanced Notification Service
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

    // Transform legacy data structure to new notification schema
    const enhancedNotificationData = {
      userId: notificationData.userId,
      notificationType: notificationData.notificationType || 'info',
      title: notificationData.title,
      message: notificationData.message,
      content: {
        text: notificationData.message,
        html: notificationData.html || notificationData.message
      },
      channels: {
        inApp: {
          enabled: true,
          read: false
        },
        email: {
          enabled: notificationData.sendEmail || false,
          emailAddress: userExists.email
        },
        sms: {
          enabled: notificationData.sendSms || false,
          phoneNumber: userExists.phone
        },
        push: {
          enabled: notificationData.sendPush || false
        }
      },
      priority: notificationData.priority || 'medium',
      category: notificationData.category || 'general',
      ...notificationData
    };

    return await Notification.create(enhancedNotificationData);
  }

  /**
   * Get user notifications with pagination
   */
  static async getUserNotifications(userId, options = {}) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    const { page = 1, limit = 20, isRead, notificationType, category, priority } = options;
    const query = { userId, isActive: true };

    // Handle read status with new channel-based structure
    if (isRead !== undefined) {
      query['channels.inApp.read'] = isRead;
    }

    // Additional filters for enhanced notification system
    if (notificationType) query.notificationType = notificationType;
    if (category) query.category = category;
    if (priority) query.priority = priority;

    const skip = (page - 1) * limit;
    const [notifications, totalCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(query)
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
    const notification = await Notification.findOne({
      _id: notificationId,
      userId,
      isActive: true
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
    const notification = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        userId,
        'channels.inApp.read': false,
        isActive: true
      },
      {
        $set: {
          'channels.inApp.read': true,
          'channels.inApp.readAt': new Date()
        }
      },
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

    return await Notification.updateMany(
      {
        userId,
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
  }

  /**
   * Get unread notification count
   */
  static async getUnreadCount(userId) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    return await Notification.countDocuments({
      userId,
      'channels.inApp.read': false,
      isActive: true
    });
  }

  /**
   * Delete a notification (soft delete)
   */
  static async deleteNotification(notificationId, userId) {
    const result = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        userId,
        isActive: true
      },
      {
        $set: {
          isActive: false,
          'lifecycle.deletedAt': new Date()
        }
      },
      { new: true }
    );

    if (!result) {
      throw new Error('NOTIFICATION_NOT_FOUND');
    }

    return true;
  }

  /**
   * Delete all notifications for a user (soft delete)
   */
  static async deleteAllNotifications(userId) {
    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    return await Notification.updateMany(
      { userId, isActive: true },
      {
        $set: {
          isActive: false,
          'lifecycle.deletedAt': new Date()
        }
      }
    );
  }

  /**
   * Create notifications for multiple users
   */
  static async createBulkNotifications(userIds, notificationData) {
    const notifications = [];

    for (const userId of userIds) {
      const user = await User.findById(userId);
      if (user) {
        const enhancedNotificationData = {
          userId,
          notificationType: notificationData.notificationType || 'info',
          title: notificationData.title,
          message: notificationData.message,
          content: {
            text: notificationData.message,
            html: notificationData.html || notificationData.message
          },
          channels: {
            inApp: {
              enabled: true,
              read: false
            },
            email: {
              enabled: notificationData.sendEmail || false,
              emailAddress: user.email
            },
            sms: {
              enabled: notificationData.sendSms || false,
              phoneNumber: user.phone
            },
            push: {
              enabled: notificationData.sendPush || false
            }
          },
          priority: notificationData.priority || 'medium',
          category: notificationData.category || 'general',
          ...notificationData
        };
        notifications.push(enhancedNotificationData);
      }
    }

    return await Notification.insertMany(notifications);
  }

  /**
   * Create notification for background task completion/failure
   * Allows users to create notifications for themselves
   */
  static async createBackgroundTaskNotification(notificationData) {
    // Ensure userId is a string, not an object
    let userId = notificationData.userId;
    if (userId && typeof userId === 'object') {
      // If it's an ObjectId, use toString(); if it's a populated object, use _id or id
      userId = userId.toString ? userId.toString() :
        (userId._id ? String(userId._id) :
          (userId.id ? String(userId.id) : String(userId)));
    } else if (userId) {
      userId = String(userId);
    }

    // Validate userId is not the string "[object Object]"
    if (!userId || userId === '[object Object]' || userId === '"[object Object]"') {
      throw new Error(`Invalid userId format: ${userId}`);
    }

    const userExists = await User.findById(userId);
    if (!userExists) {
      throw new Error('USER_NOT_FOUND');
    }

    // Enhanced notification data for background tasks
    const enhancedNotificationData = {
      userId: userId,
      notificationType: notificationData.notificationType || 'system',
      category: notificationData.category || 'info',
      priority: notificationData.priority || 'medium',
      title: notificationData.title,
      message: notificationData.message,
      shortMessage: notificationData.shortMessage || notificationData.message.substring(0, 100),
      content: {
        text: notificationData.message,
        html: notificationData.html || notificationData.message,
        ...(notificationData.content || {})
      },
      channels: {
        inApp: {
          enabled: true,
          read: false
        },
        email: {
          enabled: notificationData.sendEmail || false,
          emailAddress: userExists.email
        },
        sms: {
          enabled: notificationData.sendSms || false,
          phoneNumber: userExists.phone
        },
        push: {
          enabled: notificationData.sendPush || false
        }
      },
      relatedEntity: notificationData.relatedEntity || undefined,
      metadata: {
        source: 'system',
        sourceId: notificationData.sourceId || 'background-task',
        tags: ['background-task', notificationData.category || 'info'],
        customData: notificationData.customData || {}
      },
      lifecycle: {
        autoDelete: true,
        autoDeleteAfterDays: 7, // Auto-delete after 7 days
        isDismissible: true,
        isPersistent: false
      },
      status: 'sent',
      deliveryStatus: 'delivered'
    };

    const notification = await Notification.create(enhancedNotificationData);

    // Mark in-app as delivered immediately
    notification.channels.inApp.delivered = true;
    notification.channels.inApp.deliveredAt = new Date();
    await notification.save();

    return notification;
  }
}

module.exports = NotificationService;

/**
 * Additional notification helper methods
 * These are added to NotificationService class via prototype
 */

/**
 * Create submission approval request notification (to admin/supervisor)
 */
NotificationService.createSubmissionApprovalNotification = async function (adminUserIds, formData, submitterName) {
  const notifications = [];

  for (const adminUserId of adminUserIds) {
    try {
      const notification = await this.createBackgroundTaskNotification({
        userId: adminUserId.toString(),
        title: 'Form Submission Pending Approval',
        message: `${submitterName} has submitted ${formData.type || 'Form C'} for ${formData.clientName} (Tax Year ${formData.taxYear}). Please review and approve or reject the submission.`,
        notificationType: 'workflow',
        category: 'approval',
        priority: 'high',
        relatedEntity: {
          entityType: 'TaxFiling',
          entityId: formData.id,
          entityName: `${formData.type || 'Form C'} - ${formData.clientName}`,
          entityDescription: `Tax Year ${formData.taxYear}`
        },
        sourceId: `submission_${formData.id}`,
        customData: {
          formId: formData.id,
          formType: formData.type,
          clientName: formData.clientName,
          taxYear: formData.taxYear,
          submitterName
        }
      });
      notifications.push(notification);
    } catch (error) {
      console.error(`Failed to create submission notification for admin ${adminUserId}:`, error);
    }
  }

  return notifications;
};

/**
 * Create rejection notification (to user who submitted)
 */
NotificationService.createRejectionNotification = async function (userId, formData, rejectionReason, rejectorName) {
  return await this.createBackgroundTaskNotification({
    userId: userId.toString(),
    title: 'Form Submission Rejected',
    message: `Your ${formData.type || 'Form C'} submission for ${formData.clientName} (Tax Year ${formData.taxYear}) has been rejected by ${rejectorName}. Reason: ${rejectionReason}`,
    notificationType: 'workflow',
    category: 'error',
    priority: 'high',
    relatedEntity: {
      entityType: 'TaxFiling',
      entityId: formData.id,
      entityName: `${formData.type || 'Form C'} - ${formData.clientName}`,
      entityDescription: `Rejected by ${rejectorName}`
    },
    sourceId: `rejection_${formData.id}_${Date.now()}`,
    customData: {
      formId: formData.id,
      formType: formData.type,
      clientName: formData.clientName,
      taxYear: formData.taxYear,
      rejectionReason,
      rejectorName
    }
  });
};

/**
 * Create status flow update notification
 */
NotificationService.createStatusUpdateNotification = async function (userId, formData, oldStatus, newStatus, updaterName) {
  const statusMessages = {
    'approved': `Your ${formData.type || 'Form C'} submission for ${formData.clientName} (Tax Year ${formData.taxYear}) has been approved by ${updaterName}.`,
    'submitted': `${formData.type || 'Form C'} for ${formData.clientName} (Tax Year ${formData.taxYear}) has been submitted for approval.`,
    'draft': `${formData.type || 'Form C'} for ${formData.clientName} (Tax Year ${formData.taxYear}) has been moved back to draft.`
  };

  const message = statusMessages[newStatus] ||
    `${formData.type || 'Form C'} for ${formData.clientName} status changed from ${oldStatus} to ${newStatus}.`;

  const priorityMap = {
    'approved': 'medium',
    'rejected': 'high',
    'submitted': 'medium',
    'draft': 'low'
  };

  return await this.createBackgroundTaskNotification({
    userId: userId.toString(),
    title: `Form Status Update: ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}`,
    message,
    notificationType: 'workflow',
    category: 'success',
    priority: priorityMap[newStatus] || 'medium',
    relatedEntity: {
      entityType: 'TaxFiling',
      entityId: formData.id,
      entityName: `${formData.type || 'Form C'} - ${formData.clientName}`,
      entityDescription: `Status: ${newStatus}`
    },
    sourceId: `status_${formData.id}_${newStatus}_${Date.now()}`,
    customData: {
      formId: formData.id,
      formType: formData.type,
      clientName: formData.clientName,
      taxYear: formData.taxYear,
      oldStatus,
      newStatus,
      updaterName
    }
  });
};