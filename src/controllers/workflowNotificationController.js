const { body, param, query, validationResult } = require('express-validator');
const WorkflowNotificationService = require('../services/workflowNotificationService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Workflow Notification Controller
 * Handles workflow notification operations
 */
class WorkflowNotificationController {
  constructor() {
    this.workflowNotificationService = new WorkflowNotificationService();
  }

  /**
   * Get all workflow notifications
   * @route GET /api/workflow-notifications
   * @access Private
   */
  async getAllNotifications(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status, notificationType, workflowId, userId } = req.query;
      const filters = {};
      
      if (status) filters.status = status;
      if (notificationType) filters.notificationType = notificationType;
      if (workflowId) filters.workflowId = workflowId;
      if (userId) filters.userId = userId;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const notifications = await this.workflowNotificationService.getAllNotifications(filters, options);
      return apiResponse.successResponseWithData(res, 'Workflow notifications retrieved successfully.', notifications);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get workflow notification by ID
   * @route GET /api/workflow-notifications/:id
   * @access Private
   */
  async getNotificationById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.getNotificationById(req.params.id);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow notification retrieved successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new workflow notification
   * @route POST /api/workflow-notifications
   * @access Private
   */
  async createNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notificationData = {
        ...req.body,
        createdBy: req.user.id
      };

      const notification = await this.workflowNotificationService.createNotification(notificationData);
      return apiResponse.successResponseWithData(res, 'Workflow notification created successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update workflow notification
   * @route PUT /api/workflow-notifications/:id
   * @access Private
   */
  async updateNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const notification = await this.workflowNotificationService.updateNotification(req.params.id, updateData);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow notification updated successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete workflow notification
   * @route DELETE /api/workflow-notifications/:id
   * @access Private
   */
  async deleteNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.deleteNotification(req.params.id);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponse(res, 'Workflow notification deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get notifications by user
   * @route GET /api/workflow-notifications/user/:userId
   * @access Private
   */
  async getNotificationsByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status, notificationType, isRead } = req.query;
      const filters = {};
      
      if (status) filters.status = status;
      if (notificationType) filters.notificationType = notificationType;
      if (isRead !== undefined) filters.isRead = isRead === 'true';

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const notifications = await this.workflowNotificationService.getNotificationsByUser(
        req.params.userId,
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'User workflow notifications retrieved successfully.', notifications);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get notifications by workflow
   * @route GET /api/workflow-notifications/workflow/:workflowId
   * @access Private
   */
  async getNotificationsByWorkflow(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status, notificationType } = req.query;
      const filters = {};
      
      if (status) filters.status = status;
      if (notificationType) filters.notificationType = notificationType;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const notifications = await this.workflowNotificationService.getNotificationsByWorkflow(
        req.params.workflowId,
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'Workflow notifications retrieved successfully.', notifications);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Send notification
   * @route POST /api/workflow-notifications/:id/send
   * @access Private
   */
  async sendNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.sendNotification(req.params.id, req.user.id);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Notification sent successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Mark notification as read
   * @route PUT /api/workflow-notifications/:id/read
   * @access Private
   */
  async markAsRead(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.markAsRead(req.params.id, req.user.id);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Notification marked as read successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Mark notification as unread
   * @route PUT /api/workflow-notifications/:id/unread
   * @access Private
   */
  async markAsUnread(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.markAsUnread(req.params.id, req.user.id);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Notification marked as unread successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Mark all notifications as read for user
   * @route PUT /api/workflow-notifications/user/:userId/mark-all-read
   * @access Private
   */
  async markAllAsRead(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const result = await this.workflowNotificationService.markAllAsRead(req.params.userId, req.user.id);
      return apiResponse.successResponseWithData(res, 'All notifications marked as read successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get unread notification count
   * @route GET /api/workflow-notifications/user/:userId/unread-count
   * @access Private
   */
  async getUnreadCount(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const count = await this.workflowNotificationService.getUnreadCount(req.params.userId);
      return apiResponse.successResponseWithData(res, 'Unread notification count retrieved successfully.', { count });
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Schedule notification
   * @route POST /api/workflow-notifications/:id/schedule
   * @access Private
   */
  async scheduleNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { scheduledAt } = req.body;
      const notification = await this.workflowNotificationService.scheduleNotification(
        req.params.id,
        new Date(scheduledAt),
        req.user.id
      );
      
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Notification scheduled successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Cancel scheduled notification
   * @route DELETE /api/workflow-notifications/:id/schedule
   * @access Private
   */
  async cancelScheduledNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.cancelScheduledNotification(
        req.params.id,
        req.user.id
      );
      
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Scheduled notification cancelled successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get notification templates
   * @route GET /api/workflow-notifications/templates
   * @access Private
   */
  async getNotificationTemplates(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { category, notificationType } = req.query;
      const filters = {};
      
      if (category) filters.category = category;
      if (notificationType) filters.notificationType = notificationType;

      const templates = await this.workflowNotificationService.getNotificationTemplates(filters);
      return apiResponse.successResponseWithData(res, 'Notification templates retrieved successfully.', templates);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create notification from template
   * @route POST /api/workflow-notifications/templates/:templateId/create
   * @access Private
   */
  async createNotificationFromTemplate(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notificationData = {
        ...req.body,
        createdBy: req.user.id
      };

      const notification = await this.workflowNotificationService.createNotificationFromTemplate(
        req.params.templateId,
        notificationData
      );
      
      return apiResponse.successResponseWithData(res, 'Notification created from template successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get notification statistics
   * @route GET /api/workflow-notifications/stats
   * @access Private
   */
  async getNotificationStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, userId, workflowId, notificationType, groupBy = 'day' } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (workflowId) filters.workflowId = workflowId;
      if (notificationType) filters.notificationType = notificationType;

      const stats = await this.workflowNotificationService.getNotificationStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Notification statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Resend failed notification
   * @route POST /api/workflow-notifications/:id/resend
   * @access Private
   */
  async resendNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const notification = await this.workflowNotificationService.resendNotification(req.params.id, req.user.id);
      if (!notification) {
        return apiResponse.notFoundResponse(res, 'Workflow notification not found.');
      }

      return apiResponse.successResponseWithData(res, 'Notification resent successfully.', notification);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get pending notifications
   * @route GET /api/workflow-notifications/pending
   * @access Private
   */
  async getPendingNotifications(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, notificationType, userId } = req.query;
      const filters = { status: 'pending' };
      
      if (notificationType) filters.notificationType = notificationType;
      if (userId) filters.userId = userId;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { scheduledAt: 1, createdAt: 1 }
      };

      const notifications = await this.workflowNotificationService.getAllNotifications(filters, options);
      return apiResponse.successResponseWithData(res, 'Pending notifications retrieved successfully.', notifications);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateNotificationId = [
  param('id').isMongoId().withMessage('Invalid notification ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateWorkflowId = [
  param('workflowId').isMongoId().withMessage('Invalid workflow ID')
];

const validateTemplateId = [
  param('templateId').notEmpty().withMessage('Template ID is required')
];

const validateCreateNotification = [
  body('title').notEmpty().withMessage('Title is required'),
  body('message').notEmpty().withMessage('Message is required'),
  body('notificationType').isIn(['email', 'sms', 'push', 'in_app', 'webhook']).withMessage('Valid notification type is required'),
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('workflowId').optional().isMongoId().withMessage('Invalid workflow ID'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Valid priority is required'),
  body('scheduledAt').optional().isISO8601().withMessage('Valid scheduled date is required'),
  body('data').optional().isObject().withMessage('Data must be an object')
];

const validateUpdateNotification = [
  body('title').optional().notEmpty().withMessage('Title cannot be empty'),
  body('message').optional().notEmpty().withMessage('Message cannot be empty'),
  body('notificationType').optional().isIn(['email', 'sms', 'push', 'in_app', 'webhook']).withMessage('Valid notification type is required'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Valid priority is required'),
  body('status').optional().isIn(['pending', 'sent', 'delivered', 'failed', 'cancelled']).withMessage('Valid status is required'),
  body('scheduledAt').optional().isISO8601().withMessage('Valid scheduled date is required'),
  body('data').optional().isObject().withMessage('Data must be an object')
];

const validateScheduleNotification = [
  body('scheduledAt').isISO8601().withMessage('Valid scheduled date is required')
];

const validateCreateFromTemplate = [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('workflowId').optional().isMongoId().withMessage('Invalid workflow ID'),
  body('data').optional().isObject().withMessage('Data must be an object'),
  body('scheduledAt').optional().isISO8601().withMessage('Valid scheduled date is required')
];

const validateStatsQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('workflowId').optional().isMongoId().withMessage('Invalid workflow ID'),
  query('notificationType').optional().isIn(['email', 'sms', 'push', 'in_app', 'webhook']).withMessage('Valid notification type is required'),
  query('groupBy').optional().isIn(['hour', 'day', 'week', 'month']).withMessage('Valid groupBy parameter is required')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['pending', 'sent', 'delivered', 'failed', 'cancelled']).withMessage('Valid status is required'),
  query('notificationType').optional().isIn(['email', 'sms', 'push', 'in_app', 'webhook']).withMessage('Valid notification type is required'),
  query('isRead').optional().isBoolean().withMessage('isRead must be a boolean')
];

const validateTemplatesQuery = [
  query('category').optional().isString().withMessage('Category must be a string'),
  query('notificationType').optional().isIn(['email', 'sms', 'push', 'in_app', 'webhook']).withMessage('Valid notification type is required')
];

module.exports = {
  WorkflowNotificationController,
  validateNotificationId,
  validateUserId,
  validateWorkflowId,
  validateTemplateId,
  validateCreateNotification,
  validateUpdateNotification,
  validateScheduleNotification,
  validateCreateFromTemplate,
  validateStatsQuery,
  validatePaginationQuery,
  validateTemplatesQuery
};