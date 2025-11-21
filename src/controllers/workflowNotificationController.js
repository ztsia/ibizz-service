const { body, param, query, validationResult } = require('express-validator');
const WorkflowNotificationService = require('../services/workflowNotificationService');
const { ApiResponse, ERROR_CODES } = require('../utils/apiResponse');

const workflowNotificationService = new WorkflowNotificationService();

/**
 * Get all workflow notifications
 * @route GET /api/workflow-notifications
 * @access Private
 */
const getWorkflowNotifications = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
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

    const notifications = await workflowNotificationService.getAllNotifications(filters, options);
    return ApiResponse.success(res, 'Workflow notifications retrieved successfully.', notifications);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get workflow notification by ID
 * @route GET /api/workflow-notifications/:id
 * @access Private
 */
const getWorkflowNotification = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const notification = await workflowNotificationService.getNotificationById(req.params.id);
    if (!notification) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'Workflow notification not found.');
    }

    return ApiResponse.success(res, 'Workflow notification retrieved successfully.', notification);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Create new workflow notification
 * @route POST /api/workflow-notifications
 * @access Private
 */
const createWorkflowNotification = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const notificationData = {
      ...req.body,
      createdBy: req.user.id
    };

    const notification = await workflowNotificationService.createNotification(notificationData);
    return ApiResponse.success(res, 'Workflow notification created successfully.', notification);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Update workflow notification
 * @route PUT /api/workflow-notifications/:id
 * @access Private
 */
const updateWorkflowNotification = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const notification = await workflowNotificationService.updateNotification(req.params.id, updateData);
    if (!notification) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'Workflow notification not found.');
    }

    return ApiResponse.success(res, 'Workflow notification updated successfully.', notification);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Delete workflow notification
 * @route DELETE /api/workflow-notifications/:id
 * @access Private
 */
const deleteWorkflowNotification = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const notification = await workflowNotificationService.deleteNotification(req.params.id);
    if (!notification) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'Workflow notification not found.');
    }

    return ApiResponse.success(res, 'Workflow notification deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Mark notification as read
 * @route POST /api/workflow-notifications/:id/read
 * @access Private
 */
const markNotificationAsRead = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const notification = await workflowNotificationService.markAsRead(req.params.id, req.user.id);
    if (!notification) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'Workflow notification not found.');
    }

    return ApiResponse.success(res, 'Notification marked as read successfully.', notification);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Mark notification as unread
 * @route POST /api/workflow-notifications/:id/unread
 * @access Private
 */
const markNotificationAsUnread = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const notification = await workflowNotificationService.markAsUnread(req.params.id, req.user.id);
    if (!notification) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'Workflow notification not found.');
    }

    return ApiResponse.success(res, 'Notification marked as unread successfully.', notification);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get unread notifications
 * @route GET /api/workflow-notifications/unread
 * @access Private
 */
const getUnreadNotifications = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, notificationType } = req.query;
    const filters = { isRead: false };
    
    if (notificationType) filters.notificationType = notificationType;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const notifications = await workflowNotificationService.getUnreadNotifications(req.user.id, filters, options);
    return ApiResponse.success(res, 'Unread notifications retrieved successfully.', notifications);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get notifications by user
 * @route GET /api/workflow-notifications/user/:userId
 * @access Private
 */
const getNotificationsByUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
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

    const notifications = await workflowNotificationService.getNotificationsByUser(
      req.params.userId,
      filters,
      options
    );
    
    return ApiResponse.success(res, 'User workflow notifications retrieved successfully.', notifications);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get workflow notification statistics
 * @route GET /api/workflow-notifications/statistics
 * @access Private
 */
const getWorkflowNotificationStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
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

    const stats = await workflowNotificationService.getNotificationStats(filters, groupBy);
    return ApiResponse.success(res, 'Notification statistics retrieved successfully.', stats);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

module.exports = {
  createWorkflowNotification,
  getWorkflowNotifications,
  getWorkflowNotification,
  updateWorkflowNotification,
  deleteWorkflowNotification,
  markNotificationAsRead,
  markNotificationAsUnread,
  getUnreadNotifications,
  getNotificationsByUser,
  getWorkflowNotificationStatistics
};