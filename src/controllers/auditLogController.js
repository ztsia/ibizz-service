const { body, param, query, validationResult } = require('express-validator');
const AuditLogService = require('../services/auditLogService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Audit Log Controller
 * Handles audit log and system activity tracking operations
 */
class AuditLogController {
  constructor() {
    this.auditLogService = new AuditLogService();
  }

  /**
   * Get all audit logs
   * @route GET /api/audit-logs
   * @access Private (Admin only)
   */
  async getAllAuditLogs(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, action, resourceType, userId, startDate, endDate } = req.query;
      const filters = {};
      
      if (action) filters.action = action;
      if (resourceType) filters.resourceType = resourceType;
      if (userId) filters.userId = userId;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const auditLogs = await this.auditLogService.getAllAuditLogs(filters, options);
      return apiResponse.successResponseWithData(res, 'Audit logs retrieved successfully.', auditLogs);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get audit log by ID
   * @route GET /api/audit-logs/:id
   * @access Private (Admin only)
   */
  async getAuditLogById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const auditLog = await this.auditLogService.getAuditLogById(req.params.id);
      if (!auditLog) {
        return apiResponse.notFoundResponse(res, 'Audit log not found.');
      }

      return apiResponse.successResponseWithData(res, 'Audit log retrieved successfully.', auditLog);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new audit log
   * @route POST /api/audit-logs
   * @access Private (System only)
   */
  async createAuditLog(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const auditLogData = {
        ...req.body,
        performedBy: req.user.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      };

      const auditLog = await this.auditLogService.createAuditLog(auditLogData);
      return apiResponse.successResponseWithData(res, 'Audit log created successfully.', auditLog);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get audit logs by user
   * @route GET /api/audit-logs/user/:userId
   * @access Private
   */
  async getAuditLogsByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, action, resourceType, startDate, endDate } = req.query;
      const filters = {};
      
      if (action) filters.action = action;
      if (resourceType) filters.resourceType = resourceType;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const auditLogs = await this.auditLogService.getAuditLogsByUser(req.params.userId, filters, options);
      return apiResponse.successResponseWithData(res, 'User audit logs retrieved successfully.', auditLogs);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get audit logs by resource
   * @route GET /api/audit-logs/resource/:resourceType/:resourceId
   * @access Private
   */
  async getAuditLogsByResource(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { resourceType, resourceId } = req.params;
      const { page = 1, limit = 10, action, startDate, endDate } = req.query;
      const filters = {};
      
      if (action) filters.action = action;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const auditLogs = await this.auditLogService.getAuditLogsByResource(resourceType, resourceId, filters, options);
      return apiResponse.successResponseWithData(res, 'Resource audit logs retrieved successfully.', auditLogs);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get audit log statistics
   * @route GET /api/audit-logs/stats
   * @access Private (Admin only)
   */
  async getAuditLogStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, userId, action, resourceType, groupBy = 'day' } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (action) filters.action = action;
      if (resourceType) filters.resourceType = resourceType;

      const stats = await this.auditLogService.getAuditLogStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Audit log statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Export audit logs
   * @route GET /api/audit-logs/export
   * @access Private (Admin only)
   */
  async exportAuditLogs(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'csv', startDate, endDate, userId, action, resourceType } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (action) filters.action = action;
      if (resourceType) filters.resourceType = resourceType;

      const exportData = await this.auditLogService.exportAuditLogs(filters, format);
      if (!exportData) {
        return apiResponse.notFoundResponse(res, 'No audit logs found for export.');
      }

      res.setHeader('Content-Type', exportData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      return res.send(exportData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get security events
   * @route GET /api/audit-logs/security-events
   * @access Private (Admin only)
   */
  async getSecurityEvents(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, severity, startDate, endDate } = req.query;
      const filters = {};
      
      if (severity) filters.severity = severity;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const securityEvents = await this.auditLogService.getSecurityEvents(filters, options);
      return apiResponse.successResponseWithData(res, 'Security events retrieved successfully.', securityEvents);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get failed login attempts
   * @route GET /api/audit-logs/failed-logins
   * @access Private (Admin only)
   */
  async getFailedLoginAttempts(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, ipAddress, startDate, endDate } = req.query;
      const filters = {};
      
      if (ipAddress) filters.ipAddress = ipAddress;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const failedLogins = await this.auditLogService.getFailedLoginAttempts(filters, options);
      return apiResponse.successResponseWithData(res, 'Failed login attempts retrieved successfully.', failedLogins);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get data access logs
   * @route GET /api/audit-logs/data-access
   * @access Private (Admin only)
   */
  async getDataAccessLogs(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, userId, resourceType, accessType, startDate, endDate } = req.query;
      const filters = {};
      
      if (userId) filters.userId = userId;
      if (resourceType) filters.resourceType = resourceType;
      if (accessType) filters.accessType = accessType;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const dataAccessLogs = await this.auditLogService.getDataAccessLogs(filters, options);
      return apiResponse.successResponseWithData(res, 'Data access logs retrieved successfully.', dataAccessLogs);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get system changes
   * @route GET /api/audit-logs/system-changes
   * @access Private (Admin only)
   */
  async getSystemChanges(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, changeType, userId, startDate, endDate } = req.query;
      const filters = {};
      
      if (changeType) filters.changeType = changeType;
      if (userId) filters.userId = userId;
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const systemChanges = await this.auditLogService.getSystemChanges(filters, options);
      return apiResponse.successResponseWithData(res, 'System changes retrieved successfully.', systemChanges);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Search audit logs
   * @route POST /api/audit-logs/search
   * @access Private (Admin only)
   */
  async searchAuditLogs(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { searchTerm, filters = {}, page = 1, limit = 10 } = req.body;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { timestamp: -1 }
      };

      const searchResults = await this.auditLogService.searchAuditLogs(searchTerm, filters, options);
      return apiResponse.successResponseWithData(res, 'Audit log search completed successfully.', searchResults);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get audit log summary
   * @route GET /api/audit-logs/summary
   * @access Private (Admin only)
   */
  async getAuditLogSummary(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.timestamp = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const summary = await this.auditLogService.getAuditLogSummary(filters);
      return apiResponse.successResponseWithData(res, 'Audit log summary retrieved successfully.', summary);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateAuditLogId = [
  param('id').isMongoId().withMessage('Invalid audit log ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateResourceParams = [
  param('resourceType').notEmpty().withMessage('Resource type is required'),
  param('resourceId').isMongoId().withMessage('Invalid resource ID')
];

const validateCreateAuditLog = [
  body('action').notEmpty().withMessage('Action is required'),
  body('resourceType').notEmpty().withMessage('Resource type is required'),
  body('resourceId').optional().isMongoId().withMessage('Invalid resource ID'),
  body('userId').optional().isMongoId().withMessage('Invalid user ID'),
  body('details').optional().isObject().withMessage('Details must be an object'),
  body('severity').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Valid severity is required')
];

const validateStatsQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('action').optional().isString().withMessage('Action must be a string'),
  query('resourceType').optional().isString().withMessage('Resource type must be a string'),
  query('groupBy').optional().isIn(['hour', 'day', 'week', 'month']).withMessage('Valid groupBy parameter is required')
];

const validateExportQuery = [
  query('format').optional().isIn(['csv', 'excel', 'json', 'xml']).withMessage('Valid export format is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('action').optional().isString().withMessage('Action must be a string'),
  query('resourceType').optional().isString().withMessage('Resource type must be a string')
];

const validateSecurityEventsQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('severity').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Valid severity is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

const validateFailedLoginsQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('ipAddress').optional().isIP().withMessage('Valid IP address is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

const validateDataAccessQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('resourceType').optional().isString().withMessage('Resource type must be a string'),
  query('accessType').optional().isIn(['read', 'write', 'delete', 'update']).withMessage('Valid access type is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

const validateSystemChangesQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('changeType').optional().isIn(['create', 'update', 'delete', 'configuration']).withMessage('Valid change type is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

const validateSearchAuditLogs = [
  body('searchTerm').notEmpty().withMessage('Search term is required'),
  body('filters').optional().isObject().withMessage('Filters must be an object'),
  body('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  body('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('action').optional().isString().withMessage('Action must be a string'),
  query('resourceType').optional().isString().withMessage('Resource type must be a string'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

// Create controller instance
const controller = new AuditLogController();

// Export individual methods
module.exports = {
  createAuditLog: controller.createAuditLog.bind(controller),
  getAuditLogs: controller.getAllAuditLogs.bind(controller),
  getAuditLog: controller.getAuditLogById.bind(controller),
  getAuditLogsByUser: controller.getAuditLogsByUser.bind(controller),
  getAuditLogsByResource: controller.getAuditLogsByResource.bind(controller),
  getAuditLogStats: controller.getAuditLogStats.bind(controller),
  exportAuditLogs: controller.exportAuditLogs.bind(controller),
  getSecurityEvents: controller.getSecurityEvents.bind(controller),
  getFailedLogins: controller.getFailedLogins.bind(controller),
  getDataAccess: controller.getDataAccess.bind(controller),
  getSystemChanges: controller.getSystemChanges.bind(controller),
  searchAuditLogs: controller.searchAuditLogs.bind(controller),
  getAuditLogSummary: controller.getAuditLogSummary.bind(controller),
  validateAuditLogId,
  validateUserId,
  validateResourceParams,
  validateCreateAuditLog,
  validateStatsQuery,
  validateExportQuery,
  validateSecurityEventsQuery,
  validateFailedLoginsQuery,
  validateDataAccessQuery,
  validateSystemChangesQuery,
  validateSearchAuditLogs,
  validatePaginationQuery
};