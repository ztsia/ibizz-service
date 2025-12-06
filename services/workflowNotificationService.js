// const WorkflowNotificationRepository = require('../repositories/WorkflowNotificationRepository'); // Commented out - repository not found
const UserRepository = require('../repositories/UserRepository');
// const WorkflowInstanceRepository = require('../repositories/WorkflowInstanceRepository'); // Commented out - repository not found
const AuditLogRepository = require('../repositories/AuditLogRepository');

/**
 * Workflow Notification Service
 * Business logic for workflow notification operations
 */
class WorkflowNotificationService {
  constructor() {
    this.workflowNotificationRepository = new WorkflowNotificationRepository();
    this.userRepository = new UserRepository();
    this.workflowInstanceRepository = new WorkflowInstanceRepository();
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all workflow notifications with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated notifications
   */
  async getAllNotifications(filters = {}, options = {}) {
    try {
      return await this.workflowNotificationRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'workflowId', select: 'workflowName workflowType status' },
          { path: 'createdBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get workflow notifications: ${error.message}`);
    }
  }

  /**
   * Get workflow notification by ID
   * @param {string} id - Notification ID
   * @returns {Promise<Object|null>} Notification or null
   */
  async getNotificationById(id) {
    try {
      return await this.workflowNotificationRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email phone' },
          { path: 'workflowId', select: 'workflowName workflowType status' },
          { path: 'createdBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get workflow notification: ${error.message}`);
    }
  }

  /**
   * Create new workflow notification
   * @param {Object} notificationData - Notification data
   * @returns {Promise<Object>} Created notification
   */
  async createNotification(notificationData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(notificationData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate workflow exists if provided
      if (notificationData.workflowId) {
        const workflow = await this.workflowInstanceRepository.findById(notificationData.workflowId);
        if (!workflow) {
          throw new Error('Workflow not found');
        }
      }

      // Validate creator exists if provided
      if (notificationData.createdBy) {
        const creator = await this.userRepository.findById(notificationData.createdBy);
        if (!creator) {
          throw new Error('Creator not found');
        }
      }

      // Set default values
      const notificationDefaults = {
        status: notificationData.scheduledAt ? 'pending' : 'pending',
        priority: 'medium',
        isRead: false,
        attempts: 0,
        maxAttempts: 3
      };

      // Validate notification data
      this.validateNotificationData(notificationData);

      // Generate notification reference
      const reference = await this.generateNotificationReference();

      const notification = await this.workflowNotificationRepository.create({
        ...notificationDefaults,
        ...notificationData,
        reference
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'CREATE_WORKFLOW_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: notification._id,
        details: {
          title: notificationData.title,
          notificationType: notificationData.notificationType,
          userId: notificationData.userId,
          workflowId: notificationData.workflowId,
          reference
        },
        performedBy: notificationData.createdBy
      });

      // Auto-send if not scheduled
      if (!notificationData.scheduledAt) {
        await this.sendNotification(notification._id, notificationData.createdBy);
      }

      return notification;
    } catch (error) {
      throw new Error(`Failed to create workflow notification: ${error.message}`);
    }
  }

  /**
   * Update workflow notification
   * @param {string} id - Notification ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated notification
   */
  async updateNotification(id, updateData) {
    try {
      // Check if notification exists
      const existingNotification = await this.workflowNotificationRepository.findById(id);
      if (!existingNotification) {
        throw new Error('Workflow notification not found');
      }

      // Check if notification can be updated
      if (existingNotification.status === 'sent' && updateData.message) {
        throw new Error('Cannot update message of sent notification');
      }

      // Validate user exists if being updated
      if (updateData.userId) {
        const user = await this.userRepository.findById(updateData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      // Validate workflow exists if being updated
      if (updateData.workflowId) {
        const workflow = await this.workflowInstanceRepository.findById(updateData.workflowId);
        if (!workflow) {
          throw new Error('Workflow not found');
        }
      }

      // Validate updater exists if provided
      if (updateData.updatedBy) {
        const updater = await this.userRepository.findById(updateData.updatedBy);
        if (!updater) {
          throw new Error('Updater not found');
        }
      }

      // Validate notification data if being updated
      if (updateData.title || updateData.message || updateData.notificationType) {
        const mergedData = {
          ...existingNotification.toObject(),
          ...updateData
        };
        this.validateNotificationData(mergedData);
      }

      const updatedNotification = await this.workflowNotificationRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'UPDATE_WORKFLOW_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: id,
        details: {
          updatedFields: Object.keys(updateData),
          reference: existingNotification.reference
        },
        performedBy: updateData.updatedBy
      });

      return updatedNotification;
    } catch (error) {
      throw new Error(`Failed to update workflow notification: ${error.message}`);
    }
  }

  /**
   * Delete workflow notification
   * @param {string} id - Notification ID
   * @returns {Promise<Object|null>} Deleted notification
   */
  async deleteNotification(id) {
    try {
      // Check if notification can be deleted
      const notification = await this.workflowNotificationRepository.findById(id);
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (notification.status === 'sent') {
        throw new Error('Cannot delete sent notification');
      }

      const deletedNotification = await this.workflowNotificationRepository.delete(id);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'DELETE_WORKFLOW_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: id,
        details: {
          title: notification.title,
          notificationType: notification.notificationType,
          reference: notification.reference
        }
      });

      return deletedNotification;
    } catch (error) {
      throw new Error(`Failed to delete workflow notification: ${error.message}`);
    }
  }

  /**
   * Get notifications by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated notifications
   */
  async getNotificationsByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.workflowNotificationRepository.paginate(combinedFilters, {
        ...options,
        populate: [{ path: 'workflowId', select: 'workflowName workflowType' }]
      });
    } catch (error) {
      throw new Error(`Failed to get user notifications: ${error.message}`);
    }
  }

  /**
   * Get notifications by workflow
   * @param {string} workflowId - Workflow ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated notifications
   */
  async getNotificationsByWorkflow(workflowId, filters = {}, options = {}) {
    try {
      // Validate workflow exists
      const workflow = await this.workflowInstanceRepository.findById(workflowId);
      if (!workflow) {
        throw new Error('Workflow not found');
      }

      const combinedFilters = { workflowId, ...filters };
      return await this.workflowNotificationRepository.paginate(combinedFilters, {
        ...options,
        populate: [{ path: 'userId', select: 'firstName lastName email' }]
      });
    } catch (error) {
      throw new Error(`Failed to get workflow notifications: ${error.message}`);
    }
  }

  /**
   * Send notification
   * @param {string} id - Notification ID
   * @param {string} sentBy - User ID who sent the notification
   * @returns {Promise<Object|null>} Updated notification
   */
  async sendNotification(id, sentBy) {
    try {
      const notification = await this.workflowNotificationRepository.findById(id, {
        populate: [{ path: 'userId', select: 'firstName lastName email phone' }]
      });
      
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (notification.status === 'sent') {
        throw new Error('Notification already sent');
      }

      if (notification.status === 'cancelled') {
        throw new Error('Cannot send cancelled notification');
      }

      // Check if scheduled and not yet time
      if (notification.scheduledAt && new Date() < notification.scheduledAt) {
        throw new Error('Notification is scheduled for future delivery');
      }

      try {
        // Send notification based on type
        const sendResult = await this.processNotificationSending(notification);

        // Update notification status
        const updateData = {
          status: 'sent',
          sentAt: new Date(),
          sentBy,
          attempts: notification.attempts + 1,
          deliveryResult: sendResult
        };

        const updatedNotification = await this.workflowNotificationRepository.update(id, updateData);

        // Create audit log
        await this.auditLogRepository.create({
          action: 'SEND_WORKFLOW_NOTIFICATION',
          resourceType: 'WorkflowNotification',
          resourceId: id,
          details: {
            notificationType: notification.notificationType,
            recipient: notification.userId.email,
            reference: notification.reference,
            sendResult
          },
          performedBy: sentBy
        });

        return updatedNotification;
      } catch (sendError) {
        // Update notification with failure
        await this.workflowNotificationRepository.update(id, {
          status: 'failed',
          attempts: notification.attempts + 1,
          lastAttemptAt: new Date(),
          errorMessage: sendError.message
        });
        
        throw sendError;
      }
    } catch (error) {
      throw new Error(`Failed to send notification: ${error.message}`);
    }
  }

  /**
   * Mark notification as read
   * @param {string} id - Notification ID
   * @param {string} readBy - User ID who marked as read
   * @returns {Promise<Object|null>} Updated notification
   */
  async markAsRead(id, readBy) {
    try {
      const notification = await this.workflowNotificationRepository.findById(id);
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (notification.isRead) {
        return notification; // Already read
      }

      const updatedNotification = await this.workflowNotificationRepository.update(id, {
        isRead: true,
        readAt: new Date(),
        readBy
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'READ_WORKFLOW_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: id,
        details: {
          reference: notification.reference
        },
        performedBy: readBy
      });

      return updatedNotification;
    } catch (error) {
      throw new Error(`Failed to mark notification as read: ${error.message}`);
    }
  }

  /**
   * Mark notification as unread
   * @param {string} id - Notification ID
   * @param {string} unreadBy - User ID who marked as unread
   * @returns {Promise<Object|null>} Updated notification
   */
  async markAsUnread(id, unreadBy) {
    try {
      const notification = await this.workflowNotificationRepository.findById(id);
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (!notification.isRead) {
        return notification; // Already unread
      }

      const updatedNotification = await this.workflowNotificationRepository.update(id, {
        isRead: false,
        readAt: null,
        readBy: null
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'UNREAD_WORKFLOW_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: id,
        details: {
          reference: notification.reference
        },
        performedBy: unreadBy
      });

      return updatedNotification;
    } catch (error) {
      throw new Error(`Failed to mark notification as unread: ${error.message}`);
    }
  }

  /**
   * Mark all notifications as read for user
   * @param {string} userId - User ID
   * @param {string} readBy - User ID who marked as read
   * @returns {Promise<Object>} Update result
   */
  async markAllAsRead(userId, readBy) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const updateResult = await this.workflowNotificationRepository.updateMany(
        { userId, isRead: false },
        {
          isRead: true,
          readAt: new Date(),
          readBy
        }
      );

      // Create audit log
      await this.auditLogRepository.create({
        action: 'MARK_ALL_NOTIFICATIONS_READ',
        resourceType: 'WorkflowNotification',
        details: {
          userId,
          updatedCount: updateResult.modifiedCount
        },
        performedBy: readBy
      });

      return {
        updatedCount: updateResult.modifiedCount,
        message: `${updateResult.modifiedCount} notifications marked as read`
      };
    } catch (error) {
      throw new Error(`Failed to mark all notifications as read: ${error.message}`);
    }
  }

  /**
   * Get unread notification count for user
   * @param {string} userId - User ID
   * @returns {Promise<number>} Unread count
   */
  async getUnreadCount(userId) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      return await this.workflowNotificationRepository.countDocuments({
        userId,
        isRead: false,
        status: { $in: ['sent', 'delivered'] }
      });
    } catch (error) {
      throw new Error(`Failed to get unread notification count: ${error.message}`);
    }
  }

  /**
   * Schedule notification
   * @param {string} id - Notification ID
   * @param {Date} scheduledAt - Scheduled date
   * @param {string} scheduledBy - User ID who scheduled
   * @returns {Promise<Object|null>} Updated notification
   */
  async scheduleNotification(id, scheduledAt, scheduledBy) {
    try {
      const notification = await this.workflowNotificationRepository.findById(id);
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (notification.status === 'sent') {
        throw new Error('Cannot schedule sent notification');
      }

      if (scheduledAt <= new Date()) {
        throw new Error('Scheduled time must be in the future');
      }

      const updatedNotification = await this.workflowNotificationRepository.update(id, {
        scheduledAt,
        status: 'pending',
        scheduledBy
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'SCHEDULE_WORKFLOW_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: id,
        details: {
          scheduledAt,
          reference: notification.reference
        },
        performedBy: scheduledBy
      });

      return updatedNotification;
    } catch (error) {
      throw new Error(`Failed to schedule notification: ${error.message}`);
    }
  }

  /**
   * Cancel scheduled notification
   * @param {string} id - Notification ID
   * @param {string} cancelledBy - User ID who cancelled
   * @returns {Promise<Object|null>} Updated notification
   */
  async cancelScheduledNotification(id, cancelledBy) {
    try {
      const notification = await this.workflowNotificationRepository.findById(id);
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (notification.status !== 'pending') {
        throw new Error('Only pending notifications can be cancelled');
      }

      const updatedNotification = await this.workflowNotificationRepository.update(id, {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'CANCEL_SCHEDULED_NOTIFICATION',
        resourceType: 'WorkflowNotification',
        resourceId: id,
        details: {
          reference: notification.reference
        },
        performedBy: cancelledBy
      });

      return updatedNotification;
    } catch (error) {
      throw new Error(`Failed to cancel scheduled notification: ${error.message}`);
    }
  }

  /**
   * Get notification templates
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Array>} Notification templates
   */
  async getNotificationTemplates(filters = {}) {
    try {
      // This would typically come from a templates collection
      // For now, we'll return predefined templates
      const templates = [
        {
          id: 'template_1',
          name: 'Workflow Started',
          category: 'workflow',
          notificationType: 'email',
          title: 'Workflow Started: {{workflowName}}',
          message: 'Your workflow "{{workflowName}}" has been started and is now in progress.',
          priority: 'medium'
        },
        {
          id: 'template_2',
          name: 'Workflow Completed',
          category: 'workflow',
          notificationType: 'email',
          title: 'Workflow Completed: {{workflowName}}',
          message: 'Your workflow "{{workflowName}}" has been completed successfully.',
          priority: 'high'
        },
        {
          id: 'template_3',
          name: 'Approval Required',
          category: 'approval',
          notificationType: 'email',
          title: 'Approval Required: {{workflowName}}',
          message: 'Your approval is required for workflow "{{workflowName}}". Please review and approve.',
          priority: 'high'
        },
        {
          id: 'template_4',
          name: 'Document Upload Required',
          category: 'document',
          notificationType: 'email',
          title: 'Document Upload Required',
          message: 'Please upload the required documents to continue with your workflow.',
          priority: 'medium'
        },
        {
          id: 'template_5',
          name: 'Tax Filing Reminder',
          category: 'tax',
          notificationType: 'email',
          title: 'Tax Filing Reminder',
          message: 'This is a reminder that your tax filing deadline is approaching.',
          priority: 'high'
        },
        {
          id: 'template_6',
          name: 'System Maintenance',
          category: 'system',
          notificationType: 'in_app',
          title: 'Scheduled System Maintenance',
          message: 'The system will be under maintenance from {{startTime}} to {{endTime}}.',
          priority: 'medium'
        }
      ];

      // Apply filters
      let filteredTemplates = templates;
      if (filters.category) {
        filteredTemplates = templates.filter(t => t.category === filters.category);
      }
      if (filters.notificationType) {
        filteredTemplates = filteredTemplates.filter(t => t.notificationType === filters.notificationType);
      }

      return filteredTemplates;
    } catch (error) {
      throw new Error(`Failed to get notification templates: ${error.message}`);
    }
  }

  /**
   * Create notification from template
   * @param {string} templateId - Template ID
   * @param {Object} notificationData - Notification data
   * @returns {Promise<Object>} Created notification
   */
  async createNotificationFromTemplate(templateId, notificationData) {
    try {
      // Get template
      const templates = await this.getNotificationTemplates();
      const template = templates.find(t => t.id === templateId);
      
      if (!template) {
        throw new Error('Notification template not found');
      }

      // Process template variables
      const processedTitle = this.processTemplateVariables(template.title, notificationData.data || {});
      const processedMessage = this.processTemplateVariables(template.message, notificationData.data || {});

      // Merge template data with provided data
      const mergedData = {
        title: processedTitle,
        message: processedMessage,
        notificationType: template.notificationType,
        priority: template.priority,
        templateId,
        ...notificationData
      };

      return await this.createNotification(mergedData);
    } catch (error) {
      throw new Error(`Failed to create notification from template: ${error.message}`);
    }
  }

  /**
   * Get notification statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (hour, day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getNotificationStats(filters = {}, groupBy = 'day') {
    try {
      // Status distribution
      const statusPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgAttempts: { $avg: '$attempts' }
          }
        }
      ];

      const statusStats = await this.workflowNotificationRepository.aggregate(statusPipeline);

      // Notification type distribution
      const typePipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$notificationType',
            count: { $sum: 1 },
            successRate: {
              $avg: {
                $cond: [{ $eq: ['$status', 'sent'] }, 1, 0]
              }
            }
          }
        }
      ];

      const typeStats = await this.workflowNotificationRepository.aggregate(typePipeline);

      // Priority distribution
      const priorityPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$priority',
            count: { $sum: 1 }
          }
        }
      ];

      const priorityStats = await this.workflowNotificationRepository.aggregate(priorityPipeline);

      // Time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timePipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            sentCount: {
              $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            readCount: {
              $sum: { $cond: [{ $eq: ['$isRead', true] }, 1, 0] }
            }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.workflowNotificationRepository.aggregate(timePipeline);

      // Calculate success and read rates
      const enhancedTimeStats = timeStats.map(stat => ({
        ...stat,
        successRate: stat.count > 0 ? (stat.sentCount / stat.count) * 100 : 0,
        readRate: stat.sentCount > 0 ? (stat.readCount / stat.sentCount) * 100 : 0
      }));

      return {
        statusStats,
        typeStats,
        priorityStats,
        timeStats: enhancedTimeStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get notification statistics: ${error.message}`);
    }
  }

  /**
   * Resend failed notification
   * @param {string} id - Notification ID
   * @param {string} resentBy - User ID who resent
   * @returns {Promise<Object|null>} Updated notification
   */
  async resendNotification(id, resentBy) {
    try {
      const notification = await this.workflowNotificationRepository.findById(id);
      if (!notification) {
        throw new Error('Workflow notification not found');
      }

      if (notification.status !== 'failed') {
        throw new Error('Only failed notifications can be resent');
      }

      if (notification.attempts >= notification.maxAttempts) {
        throw new Error('Maximum retry attempts exceeded');
      }

      // Reset notification for resending
      await this.workflowNotificationRepository.update(id, {
        status: 'pending',
        errorMessage: null,
        lastAttemptAt: null
      });

      // Send notification
      return await this.sendNotification(id, resentBy);
    } catch (error) {
      throw new Error(`Failed to resend notification: ${error.message}`);
    }
  }

  /**
   * Generate notification reference
   * @returns {Promise<string>} Reference number
   */
  async generateNotificationReference() {
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `WN${timestamp}${random}`;
  }

  /**
   * Validate notification data
   * @param {Object} notificationData - Notification data to validate
   */
  validateNotificationData(notificationData) {
    if (!notificationData.title) {
      throw new Error('Title is required');
    }

    if (!notificationData.message) {
      throw new Error('Message is required');
    }

    if (!notificationData.notificationType) {
      throw new Error('Notification type is required');
    }

    const validTypes = ['email', 'sms', 'push', 'in_app', 'webhook'];
    if (!validTypes.includes(notificationData.notificationType)) {
      throw new Error('Invalid notification type');
    }

    const validPriorities = ['low', 'medium', 'high', 'urgent'];
    if (notificationData.priority && !validPriorities.includes(notificationData.priority)) {
      throw new Error('Invalid priority level');
    }

    if (notificationData.scheduledAt && new Date(notificationData.scheduledAt) <= new Date()) {
      throw new Error('Scheduled time must be in the future');
    }
  }

  /**
   * Process notification sending based on type
   * @param {Object} notification - Notification object
   * @returns {Promise<Object>} Send result
   */
  async processNotificationSending(notification) {
    try {
      switch (notification.notificationType) {
        case 'email':
          return await this.sendEmailNotification(notification);
        case 'sms':
          return await this.sendSMSNotification(notification);
        case 'push':
          return await this.sendPushNotification(notification);
        case 'in_app':
          return await this.sendInAppNotification(notification);
        case 'webhook':
          return await this.sendWebhookNotification(notification);
        default:
          throw new Error(`Unsupported notification type: ${notification.notificationType}`);
      }
    } catch (error) {
      throw new Error(`Failed to process notification sending: ${error.message}`);
    }
  }

  /**
   * Send email notification
   * @param {Object} notification - Notification object
   * @returns {Promise<Object>} Send result
   */
  async sendEmailNotification(notification) {
    // Here you would integrate with email service (SendGrid, AWS SES, etc.)
    // For now, we'll simulate the email sending
    await new Promise(resolve => setTimeout(resolve, 100)); // Simulate delay
    
    return {
      type: 'email',
      recipient: notification.userId.email,
      messageId: `email_${Date.now()}`,
      status: 'sent',
      timestamp: new Date()
    };
  }

  /**
   * Send SMS notification
   * @param {Object} notification - Notification object
   * @returns {Promise<Object>} Send result
   */
  async sendSMSNotification(notification) {
    // Here you would integrate with SMS service (Twilio, AWS SNS, etc.)
    // For now, we'll simulate the SMS sending
    if (!notification.userId.phone) {
      throw new Error('User phone number not available');
    }
    
    await new Promise(resolve => setTimeout(resolve, 200)); // Simulate delay
    
    return {
      type: 'sms',
      recipient: notification.userId.phone,
      messageId: `sms_${Date.now()}`,
      status: 'sent',
      timestamp: new Date()
    };
  }

  /**
   * Send push notification
   * @param {Object} notification - Notification object
   * @returns {Promise<Object>} Send result
   */
  async sendPushNotification(notification) {
    // Here you would integrate with push notification service (FCM, APNS, etc.)
    // For now, we'll simulate the push notification sending
    await new Promise(resolve => setTimeout(resolve, 150)); // Simulate delay
    
    return {
      type: 'push',
      recipient: notification.userId._id,
      messageId: `push_${Date.now()}`,
      status: 'sent',
      timestamp: new Date()
    };
  }

  /**
   * Send in-app notification
   * @param {Object} notification - Notification object
   * @returns {Promise<Object>} Send result
   */
  async sendInAppNotification(notification) {
    // In-app notifications are typically stored in database and shown in UI
    // This is already handled by creating the notification record
    return {
      type: 'in_app',
      recipient: notification.userId._id,
      messageId: `inapp_${Date.now()}`,
      status: 'sent',
      timestamp: new Date()
    };
  }

  /**
   * Send webhook notification
   * @param {Object} notification - Notification object
   * @returns {Promise<Object>} Send result
   */
  async sendWebhookNotification(notification) {
    // Here you would make HTTP request to webhook URL
    // For now, we'll simulate the webhook call
    if (!notification.data || !notification.data.webhookUrl) {
      throw new Error('Webhook URL not provided');
    }
    
    await new Promise(resolve => setTimeout(resolve, 300)); // Simulate delay
    
    return {
      type: 'webhook',
      url: notification.data.webhookUrl,
      messageId: `webhook_${Date.now()}`,
      status: 'sent',
      timestamp: new Date()
    };
  }

  /**
   * Process template variables
   * @param {string} template - Template string
   * @param {Object} data - Data for variable replacement
   * @returns {string} Processed string
   */
  processTemplateVariables(template, data) {
    let processed = template;
    
    // Replace variables in format {{variableName}}
    const variableRegex = /\{\{([^}]+)\}\}/g;
    processed = processed.replace(variableRegex, (match, variableName) => {
      const value = data[variableName.trim()];
      return value !== undefined ? value : match;
    });
    
    return processed;
  }

  /**
   * Get time grouping for aggregation
   * @param {string} groupBy - Group by period
   * @returns {Object} MongoDB grouping expression
   */
  getTimeGrouping(groupBy) {
    switch (groupBy) {
      case 'hour':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
          hour: { $hour: '$createdAt' }
        };
      case 'day':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
      case 'week':
        return {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' }
        };
      case 'month':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        };
      default:
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
    }
  }
}

module.exports = WorkflowNotificationService;