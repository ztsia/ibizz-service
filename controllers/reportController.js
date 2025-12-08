const { body, param, query, validationResult } = require('express-validator');
const ReportService = require('../services/reportService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Report Controller
 * Handles report generation and management operations
 */
class ReportController {
  constructor() {
    this.reportService = new ReportService();
  }

  /**
   * Get all reports
   * @route GET /api/reports
   * @access Private
   */
  async getAllReports(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, reportType, status, userId } = req.query;
      const filters = {};
      
      if (reportType) filters.reportType = reportType;
      if (status) filters.status = status;
      if (userId) filters.userId = userId;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const reports = await this.reportService.getAllReports(filters, options);
      return apiResponse.successResponseWithData(res, 'Reports retrieved successfully.', reports);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get report by ID
   * @route GET /api/reports/:id
   * @access Private
   */
  async getReportById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const report = await this.reportService.getReportById(req.params.id);
      if (!report) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponseWithData(res, 'Report retrieved successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new report
   * @route POST /api/reports
   * @access Private
   */
  async createReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const reportData = {
        ...req.body,
        createdBy: req.user.id
      };

      const report = await this.reportService.createReport(reportData);
      return apiResponse.successResponseWithData(res, 'Report created successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update report
   * @route PUT /api/reports/:id
   * @access Private
   */
  async updateReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const report = await this.reportService.updateReport(req.params.id, updateData);
      if (!report) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponseWithData(res, 'Report updated successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete report
   * @route DELETE /api/reports/:id
   * @access Private
   */
  async deleteReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const report = await this.reportService.deleteReport(req.params.id);
      if (!report) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponse(res, 'Report deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get reports by user
   * @route GET /api/reports/user/:userId
   * @access Private
   */
  async getReportsByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, reportType, status } = req.query;
      const filters = {};
      
      if (reportType) filters.reportType = reportType;
      if (status) filters.status = status;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const reports = await this.reportService.getReportsByUser(req.params.userId, filters, options);
      return apiResponse.successResponseWithData(res, 'User reports retrieved successfully.', reports);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Generate report
   * @route POST /api/reports/:id/generate
   * @access Private
   */
  async generateReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'pdf' } = req.body;
      const report = await this.reportService.generateReport(req.params.id, format, req.user.id);
      if (!report) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponseWithData(res, 'Report generated successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Download report
   * @route GET /api/reports/:id/download
   * @access Private
   */
  async downloadReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'pdf' } = req.query;
      const fileData = await this.reportService.downloadReport(req.params.id, format);
      if (!fileData) {
        return apiResponse.notFoundResponse(res, 'Report file not found.');
      }

      res.setHeader('Content-Type', fileData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileData.filename}"`);
      return res.send(fileData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Schedule report
   * @route POST /api/reports/:id/schedule
   * @access Private
   */
  async scheduleReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { frequency, startDate, endDate, recipients } = req.body;
      const report = await this.reportService.scheduleReport(
        req.params.id,
        frequency,
        startDate,
        endDate,
        recipients,
        req.user.id
      );
      
      if (!report) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponseWithData(res, 'Report scheduled successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Cancel scheduled report
   * @route DELETE /api/reports/:id/schedule
   * @access Private
   */
  async cancelScheduledReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const report = await this.reportService.cancelScheduledReport(req.params.id, req.user.id);
      if (!report) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponseWithData(res, 'Scheduled report cancelled successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get report templates
   * @route GET /api/reports/templates
   * @access Private
   */
  async getReportTemplates(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { category, page = 1, limit = 20 } = req.query;
      const filters = {};
      
      if (category) filters.category = category;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { name: 1 }
      };

      const templates = await this.reportService.getReportTemplates(filters, options);
      return apiResponse.successResponseWithData(res, 'Report templates retrieved successfully.', templates);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create report from template
   * @route POST /api/reports/templates/:templateId/create
   * @access Private
   */
  async createReportFromTemplate(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const reportData = {
        ...req.body,
        createdBy: req.user.id
      };

      const report = await this.reportService.createReportFromTemplate(
        req.params.templateId,
        reportData
      );
      
      return apiResponse.successResponseWithData(res, 'Report created from template successfully.', report);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get report statistics
   * @route GET /api/reports/stats
   * @access Private
   */
  async getReportStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, userId, reportType, groupBy = 'month' } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (reportType) filters.reportType = reportType;

      const stats = await this.reportService.getReportStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Report statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Share report
   * @route POST /api/reports/:id/share
   * @access Private
   */
  async shareReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { recipients, message, expiresAt } = req.body;
      const shareResult = await this.reportService.shareReport(
        req.params.id,
        recipients,
        message,
        expiresAt,
        req.user.id
      );
      
      if (!shareResult) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      return apiResponse.successResponseWithData(res, 'Report shared successfully.', shareResult);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get shared reports
   * @route GET /api/reports/shared
   * @access Private
   */
  async getSharedReports(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status } = req.query;
      const filters = { sharedWith: req.user.email };
      
      if (status) filters.shareStatus = status;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { sharedAt: -1 }
      };

      const reports = await this.reportService.getSharedReports(filters, options);
      return apiResponse.successResponseWithData(res, 'Shared reports retrieved successfully.', reports);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Export report data
   * @route GET /api/reports/:id/export
   * @access Private
   */
  async exportReportData(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'csv' } = req.query;
      const exportData = await this.reportService.exportReportData(req.params.id, format);
      if (!exportData) {
        return apiResponse.notFoundResponse(res, 'Report not found.');
      }

      res.setHeader('Content-Type', exportData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      return res.send(exportData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateReportId = [
  param('id').isMongoId().withMessage('Invalid report ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateTemplateId = [
  param('templateId').isMongoId().withMessage('Invalid template ID')
];

const validateCreateReport = [
  body('reportName').notEmpty().withMessage('Report name is required'),
  body('reportType').isIn(['tax_summary', 'financial_statement', 'audit_trail', 'compliance_report', 'custom']).withMessage('Valid report type is required'),
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('parameters').optional().isObject().withMessage('Parameters must be an object'),
  body('filters').optional().isObject().withMessage('Filters must be an object')
];

const validateUpdateReport = [
  body('reportName').optional().notEmpty().withMessage('Report name cannot be empty'),
  body('reportType').optional().isIn(['tax_summary', 'financial_statement', 'audit_trail', 'compliance_report', 'custom']).withMessage('Valid report type is required'),
  body('parameters').optional().isObject().withMessage('Parameters must be an object'),
  body('filters').optional().isObject().withMessage('Filters must be an object'),
  body('status').optional().isIn(['draft', 'generating', 'completed', 'failed', 'scheduled']).withMessage('Valid status is required')
];

const validateGenerateReport = [
  body('format').optional().isIn(['pdf', 'excel', 'csv', 'html']).withMessage('Valid format is required')
];

const validateScheduleReport = [
  body('frequency').isIn(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']).withMessage('Valid frequency is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  body('recipients').isArray({ min: 1 }).withMessage('At least one recipient is required'),
  body('recipients.*').isEmail().withMessage('All recipients must be valid email addresses')
];

const validateShareReport = [
  body('recipients').isArray({ min: 1 }).withMessage('At least one recipient is required'),
  body('recipients.*').isEmail().withMessage('All recipients must be valid email addresses'),
  body('message').optional().isString().withMessage('Message must be a string'),
  body('expiresAt').optional().isISO8601().withMessage('Valid expiration date is required')
];

const validateStatsQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('reportType').optional().isIn(['tax_summary', 'financial_statement', 'audit_trail', 'compliance_report', 'custom']).withMessage('Valid report type is required'),
  query('groupBy').optional().isIn(['day', 'week', 'month', 'year']).withMessage('Valid groupBy parameter is required')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('reportType').optional().isIn(['tax_summary', 'financial_statement', 'audit_trail', 'compliance_report', 'custom']).withMessage('Valid report type is required'),
  query('status').optional().isIn(['draft', 'generating', 'completed', 'failed', 'scheduled']).withMessage('Valid status is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID')
];

const validateExportQuery = [
  query('format').optional().isIn(['csv', 'excel', 'json', 'xml']).withMessage('Valid export format is required')
];

// Create controller instance
const controller = new ReportController();

// Export individual methods
module.exports = {
  createReport: controller.createReport.bind(controller),
  getReports: controller.getAllReports.bind(controller),
  getReport: controller.getReportById.bind(controller),
  updateReport: controller.updateReport.bind(controller),
  deleteReport: controller.deleteReport.bind(controller),
  getReportsByUser: controller.getReportsByUser.bind(controller),
  generateReport: controller.generateReport.bind(controller),
  downloadReport: controller.downloadReport.bind(controller),
  scheduleReport: controller.scheduleReport.bind(controller),
  cancelScheduledReport: controller.cancelScheduledReport.bind(controller),
  getReportTemplates: controller.getReportTemplates.bind(controller),
  getReportStats: controller.getReportStats.bind(controller),
  shareReport: controller.shareReport.bind(controller),
  getSharedReports: controller.getSharedReports.bind(controller),
  exportReportData: controller.exportReportData.bind(controller),
  validateReportId,
  validateUserId,
  validateTemplateId,
  validateCreateReport,
  validateUpdateReport,
  validateGenerateReport,
  validateScheduleReport,
  validateShareReport,
  validateStatsQuery,
  validatePaginationQuery,
  validateExportQuery
};