const UserActionLogService = require('../services/userActionLogService');
const ApiResponse = require('../utils/ApiResponse');
const { validationResult } = require('express-validator');

/**
 * User Action Log Controller
 * Handles user action logging and audit trail operations
 */
class UserActionLogController {
  /**
   * Create a new user action log
   * @route POST /api/user-action-logs
   */
  async createActionLog(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const actionLog = await UserActionLogService.createActionLog(req.body, req.user, req.ip, req.get('User-Agent'));
      return ApiResponse.success(res, actionLog, 'User action log created successfully', 201);
    } catch (error) {
      console.error('Error creating user action log:', error);
      return ApiResponse.error(res, 'Failed to create user action log', 500);
    }
  }

  /**
   * Get all user action logs with filtering
   * @route GET /api/user-action-logs
   */
  async getActionLogs(req, res) {
    try {
      const { 
        page = 1, 
        limit = 10, 
        userId, 
        action, 
        resource, 
        startDate, 
        endDate 
      } = req.query;
      
      const filters = { userId, action, resource, startDate, endDate };
      
      const result = await UserActionLogService.getActionLogs(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'User action logs retrieved successfully');
    } catch (error) {
      console.error('Error retrieving user action logs:', error);
      return ApiResponse.error(res, 'Failed to retrieve user action logs', 500);
    }
  }

  /**
   * Get user action log by ID
   * @route GET /api/user-action-logs/:id
   */
  async getActionLogById(req, res) {
    try {
      const { id } = req.params;
      const actionLog = await UserActionLogService.getActionLogById(id, req.user);
      
      if (!actionLog) {
        return ApiResponse.notFound(res, 'User action log not found');
      }
      
      return ApiResponse.success(res, actionLog, 'User action log retrieved successfully');
    } catch (error) {
      console.error('Error retrieving user action log:', error);
      return ApiResponse.error(res, 'Failed to retrieve user action log', 500);
    }
  }

  /**
   * Get action logs by user ID
   * @route GET /api/user-action-logs/user/:userId
   */
  async getActionLogsByUser(req, res) {
    try {
      const { userId } = req.params;
      const { page = 1, limit = 10, action, resource, startDate, endDate } = req.query;
      
      const filters = { action, resource, startDate, endDate };
      
      const result = await UserActionLogService.getActionLogsByUser(userId, filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'User action logs retrieved successfully');
    } catch (error) {
      console.error('Error retrieving user action logs:', error);
      return ApiResponse.error(res, 'Failed to retrieve user action logs', 500);
    }
  }

  /**
   * Get action logs by action type
   * @route GET /api/user-action-logs/action/:action
   */
  async getActionLogsByAction(req, res) {
    try {
      const { action } = req.params;
      const { page = 1, limit = 10, userId, resource, startDate, endDate } = req.query;
      
      const filters = { userId, resource, startDate, endDate };
      
      const result = await UserActionLogService.getActionLogsByAction(action, filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'Action logs retrieved successfully');
    } catch (error) {
      console.error('Error retrieving action logs:', error);
      return ApiResponse.error(res, 'Failed to retrieve action logs', 500);
    }
  }

  /**
   * Get action logs by resource
   * @route GET /api/user-action-logs/resource/:resource
   */
  async getActionLogsByResource(req, res) {
    try {
      const { resource } = req.params;
      const { page = 1, limit = 10, userId, action, startDate, endDate } = req.query;
      
      const filters = { userId, action, startDate, endDate };
      
      const result = await UserActionLogService.getActionLogsByResource(resource, filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'Resource action logs retrieved successfully');
    } catch (error) {
      console.error('Error retrieving resource action logs:', error);
      return ApiResponse.error(res, 'Failed to retrieve resource action logs', 500);
    }
  }

  /**
   * Get action statistics
   * @route GET /api/user-action-logs/stats
   */
  async getActionStatistics(req, res) {
    try {
      const { startDate, endDate, userId, groupBy = 'action' } = req.query;
      
      const filters = { startDate, endDate, userId };
      
      const stats = await UserActionLogService.getActionStatistics(filters, groupBy, req.user);
      
      return ApiResponse.success(res, stats, 'Action statistics retrieved successfully');
    } catch (error) {
      console.error('Error retrieving action statistics:', error);
      return ApiResponse.error(res, 'Failed to retrieve action statistics', 500);
    }
  }

  /**
   * Get recent actions for a user
   * @route GET /api/user-action-logs/recent
   */
  async getRecentActions(req, res) {
    try {
      const { limit = 10, userId } = req.query;
      
      const actions = await UserActionLogService.getRecentActions({
        limit: parseInt(limit),
        userId: userId || req.user._id
      }, req.user);
      
      return ApiResponse.success(res, actions, 'Recent actions retrieved successfully');
    } catch (error) {
      console.error('Error retrieving recent actions:', error);
      return ApiResponse.error(res, 'Failed to retrieve recent actions', 500);
    }
  }

  /**
   * Get user activity summary
   * @route GET /api/user-action-logs/activity-summary
   */
  async getActivitySummary(req, res) {
    try {
      const { startDate, endDate, userId } = req.query;
      
      const filters = { startDate, endDate, userId: userId || req.user._id };
      
      const summary = await UserActionLogService.getActivitySummary(filters, req.user);
      
      return ApiResponse.success(res, summary, 'Activity summary retrieved successfully');
    } catch (error) {
      console.error('Error retrieving activity summary:', error);
      return ApiResponse.error(res, 'Failed to retrieve activity summary', 500);
    }
  }

  /**
   * Export action logs
   * @route GET /api/user-action-logs/export
   */
  async exportActionLogs(req, res) {
    try {
      const { format = 'csv', startDate, endDate, userId, action, resource } = req.query;
      
      const filters = { startDate, endDate, userId, action, resource };
      
      const exportData = await UserActionLogService.exportActionLogs(filters, format, req.user);
      
      // Set appropriate headers for file download
      const filename = `action-logs-${new Date().toISOString().split('T')[0]}.${format}`;
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
      } else if (format === 'json') {
        res.setHeader('Content-Type', 'application/json');
      }
      
      return res.send(exportData);
    } catch (error) {
      console.error('Error exporting action logs:', error);
      return ApiResponse.error(res, 'Failed to export action logs', 500);
    }
  }

  /**
   * Delete old action logs (admin only)
   * @route DELETE /api/user-action-logs/cleanup
   */
  async cleanupOldLogs(req, res) {
    try {
      const { olderThanDays = 365 } = req.query;
      
      const result = await UserActionLogService.cleanupOldLogs(parseInt(olderThanDays), req.user);
      
      return ApiResponse.success(res, result, 'Old action logs cleaned up successfully');
    } catch (error) {
      console.error('Error cleaning up old logs:', error);
      return ApiResponse.error(res, 'Failed to cleanup old logs', 500);
    }
  }
}

// Create controller instance
const controller = new UserActionLogController();

// Export individual methods
module.exports = {
  createUserActionLog: controller.createActionLog.bind(controller),
  getUserActionLogs: controller.getActionLogs.bind(controller),
  getUserActionLog: controller.getActionLogById.bind(controller),
  getUserActionLogsByUser: controller.getActionLogsByUser.bind(controller),
  getUserActionLogsByAction: controller.getActionLogsByAction.bind(controller),
  getUserActionLogsByResource: controller.getActionLogsByResource.bind(controller),
  getUserActionStatistics: controller.getActionStatistics.bind(controller),
  getRecentUserActions: controller.getRecentActions.bind(controller),
  getUserActivitySummary: controller.getActivitySummary.bind(controller),
  exportUserActionLogs: controller.exportActionLogs.bind(controller),
  cleanupOldUserActionLogs: controller.cleanupOldLogs.bind(controller)
};