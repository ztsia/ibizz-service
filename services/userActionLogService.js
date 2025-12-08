const UserActionLogRepository = require('../repositories/UserActionLogRepository');
const UserRepository = require('../repositories/UserRepository');
const { AppError } = require('../utils/AppError');

/**
 * User Action Log Service
 * Business logic for user action logging and audit trail operations
 */
class UserActionLogService {
  /**
   * Create a new user action log
   */
  async createActionLog(actionData, user, ipAddress, userAgent) {
    try {
      // Validate user exists
      if (actionData.userId) {
        const targetUser = await UserRepository.findById(actionData.userId);
        if (!targetUser) {
          throw new AppError('Target user not found', 404);
        }
      }

      // Set default values
      const logData = {
        ...actionData,
        userId: actionData.userId || user._id,
        ipAddress: ipAddress || 'unknown',
        userAgent: userAgent || 'unknown',
        createdAt: new Date()
      };

      const actionLog = await UserActionLogRepository.create(logData);
      return actionLog;
    } catch (error) {
      console.error('Error in createActionLog:', error);
      throw error;
    }
  }

  /**
   * Log user action automatically (helper method)
   */
  async logAction(userId, action, resource, details, ipAddress, userAgent) {
    try {
      const logData = {
        userId,
        action,
        resource,
        details,
        ipAddress: ipAddress || 'unknown',
        userAgent: userAgent || 'unknown',
        createdAt: new Date()
      };

      const actionLog = await UserActionLogRepository.create(logData);
      return actionLog;
    } catch (error) {
      // Use logger if available, fallback to console
      const logError = (typeof require !== 'undefined') ? 
        (() => {
          try {
            const loggerModule = require('../logger.js');
            return loggerModule.logger || loggerModule.default?.logger || console;
          } catch (e) {
            return console;
          }
        })() : console;
      logError.error('Error in logAction:', error);
      // Don't throw error for logging failures to avoid breaking main operations
      return null;
    }
  }

  /**
   * Get user action logs with filtering and pagination
   */
  async getActionLogs(filters, pagination, user) {
    try {
      // Apply role-based filtering
      const queryFilters = { ...filters };
      
      if (user.role !== 'admin') {
        // Non-admin users can only see their own action logs
        queryFilters.userId = user._id;
      }

      // Handle date filtering
      if (filters.startDate || filters.endDate) {
        queryFilters.createdAt = {};
        if (filters.startDate) {
          queryFilters.createdAt.$gte = new Date(filters.startDate);
        }
        if (filters.endDate) {
          queryFilters.createdAt.$lte = new Date(filters.endDate);
        }
      }

      // Remove undefined filters and date filters (handled above)
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '' || 
            key === 'startDate' || key === 'endDate') {
          delete queryFilters[key];
        }
      });

      const result = await UserActionLogRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      console.error('Error in getActionLogs:', error);
      throw error;
    }
  }

  /**
   * Get user action log by ID
   */
  async getActionLogById(logId, user) {
    try {
      const actionLog = await UserActionLogRepository.findById(logId);
      
      if (!actionLog) {
        return null;
      }

      // Check permissions
      if (user.role !== 'admin' && actionLog.userId.toString() !== user._id.toString()) {
        throw new AppError('Access denied to this action log', 403);
      }

      return actionLog;
    } catch (error) {
      console.error('Error in getActionLogById:', error);
      throw error;
    }
  }

  /**
   * Get action logs by user ID
   */
  async getActionLogsByUser(userId, filters, pagination, user) {
    try {
      // Check permissions
      if (user.role !== 'admin' && userId !== user._id.toString()) {
        throw new AppError('Access denied to other user action logs', 403);
      }

      // Validate target user exists
      const targetUser = await UserRepository.findById(userId);
      if (!targetUser) {
        throw new AppError('User not found', 404);
      }

      const queryFilters = { userId, ...filters };
      
      // Handle date filtering
      if (filters.startDate || filters.endDate) {
        queryFilters.createdAt = {};
        if (filters.startDate) {
          queryFilters.createdAt.$gte = new Date(filters.startDate);
        }
        if (filters.endDate) {
          queryFilters.createdAt.$lte = new Date(filters.endDate);
        }
      }

      // Remove undefined filters and date filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '' || 
            key === 'startDate' || key === 'endDate') {
          delete queryFilters[key];
        }
      });

      const result = await UserActionLogRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      console.error('Error in getActionLogsByUser:', error);
      throw error;
    }
  }

  /**
   * Get action logs by action type
   */
  async getActionLogsByAction(action, filters, pagination, user) {
    try {
      const queryFilters = { action, ...filters };
      
      // Apply role-based filtering
      if (user.role !== 'admin') {
        queryFilters.userId = user._id;
      }

      // Handle date filtering
      if (filters.startDate || filters.endDate) {
        queryFilters.createdAt = {};
        if (filters.startDate) {
          queryFilters.createdAt.$gte = new Date(filters.startDate);
        }
        if (filters.endDate) {
          queryFilters.createdAt.$lte = new Date(filters.endDate);
        }
      }

      // Remove undefined filters and date filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '' || 
            key === 'startDate' || key === 'endDate') {
          delete queryFilters[key];
        }
      });

      const result = await UserActionLogRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      console.error('Error in getActionLogsByAction:', error);
      throw error;
    }
  }

  /**
   * Get action logs by resource
   */
  async getActionLogsByResource(resource, filters, pagination, user) {
    try {
      const queryFilters = { resource, ...filters };
      
      // Apply role-based filtering
      if (user.role !== 'admin') {
        queryFilters.userId = user._id;
      }

      // Handle date filtering
      if (filters.startDate || filters.endDate) {
        queryFilters.createdAt = {};
        if (filters.startDate) {
          queryFilters.createdAt.$gte = new Date(filters.startDate);
        }
        if (filters.endDate) {
          queryFilters.createdAt.$lte = new Date(filters.endDate);
        }
      }

      // Remove undefined filters and date filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '' || 
            key === 'startDate' || key === 'endDate') {
          delete queryFilters[key];
        }
      });

      const result = await UserActionLogRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      console.error('Error in getActionLogsByResource:', error);
      throw error;
    }
  }

  /**
   * Get action statistics
   */
  async getActionStatistics(filters, groupBy, user) {
    try {
      // Apply role-based filtering
      if (user.role !== 'admin') {
        filters.userId = user._id;
      }

      const stats = await UserActionLogRepository.getActionStatistics(filters, groupBy);
      return stats;
    } catch (error) {
      console.error('Error in getActionStatistics:', error);
      throw error;
    }
  }

  /**
   * Get recent actions for a user
   */
  async getRecentActions(options, user) {
    try {
      const { limit, userId } = options;
      
      // Check permissions
      if (user.role !== 'admin' && userId && userId !== user._id.toString()) {
        throw new AppError('Access denied to other user actions', 403);
      }

      const targetUserId = userId || user._id;
      const actions = await UserActionLogRepository.getRecentActions(targetUserId, limit);
      return actions;
    } catch (error) {
      console.error('Error in getRecentActions:', error);
      throw error;
    }
  }

  /**
   * Get user activity summary
   */
  async getActivitySummary(filters, user) {
    try {
      // Check permissions
      if (user.role !== 'admin' && filters.userId && filters.userId !== user._id.toString()) {
        throw new AppError('Access denied to other user activity', 403);
      }

      const targetUserId = filters.userId || user._id;
      const summary = await UserActionLogRepository.getActivitySummary(targetUserId, filters);
      return summary;
    } catch (error) {
      console.error('Error in getActivitySummary:', error);
      throw error;
    }
  }

  /**
   * Export action logs
   */
  async exportActionLogs(filters, format, user) {
    try {
      // Apply role-based filtering
      if (user.role !== 'admin') {
        filters.userId = user._id;
      }

      // Handle date filtering
      const queryFilters = { ...filters };
      if (filters.startDate || filters.endDate) {
        queryFilters.createdAt = {};
        if (filters.startDate) {
          queryFilters.createdAt.$gte = new Date(filters.startDate);
        }
        if (filters.endDate) {
          queryFilters.createdAt.$lte = new Date(filters.endDate);
        }
      }

      // Remove undefined filters and date filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '' || 
            key === 'startDate' || key === 'endDate') {
          delete queryFilters[key];
        }
      });

      const logs = await UserActionLogRepository.findAll(queryFilters);
      
      if (format === 'csv') {
        return this.convertToCSV(logs);
      } else if (format === 'json') {
        return JSON.stringify(logs, null, 2);
      } else {
        throw new AppError('Unsupported export format', 400);
      }
    } catch (error) {
      console.error('Error in exportActionLogs:', error);
      throw error;
    }
  }

  /**
   * Convert logs to CSV format
   */
  convertToCSV(logs) {
    if (!logs || logs.length === 0) {
      return 'No data available';
    }

    const headers = ['Date', 'User ID', 'Action', 'Resource', 'IP Address', 'User Agent', 'Details'];
    const csvRows = [headers.join(',')];

    logs.forEach(log => {
      const row = [
        log.createdAt ? log.createdAt.toISOString() : '',
        log.userId || '',
        log.action || '',
        log.resource || '',
        log.ipAddress || '',
        log.userAgent ? `"${log.userAgent.replace(/"/g, '""')}"` : '',
        log.details ? `"${JSON.stringify(log.details).replace(/"/g, '""')}"` : ''
      ];
      csvRows.push(row.join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * Cleanup old action logs (admin only)
   */
  async cleanupOldLogs(olderThanDays, user) {
    try {
      // Validate user permissions
      if (user.role !== 'admin') {
        throw new AppError('Insufficient permissions to cleanup logs', 403);
      }

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

      const result = await UserActionLogRepository.deleteOldLogs(cutoffDate);
      return {
        deletedCount: result.deletedCount,
        cutoffDate: cutoffDate.toISOString(),
        olderThanDays
      };
    } catch (error) {
      console.error('Error in cleanupOldLogs:', error);
      throw error;
    }
  }
}

module.exports = new UserActionLogService();