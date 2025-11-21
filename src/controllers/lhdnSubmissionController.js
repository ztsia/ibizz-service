const { body, param, query, validationResult } = require('express-validator');
const LhdnSubmissionService = require('../services/lhdnSubmissionService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * LHDN Submission Controller
 * Handles LHDN (Lembaga Hasil Dalam Negeri) submission operations
 */
class LhdnSubmissionController {
  constructor() {
    this.lhdnSubmissionService = new LhdnSubmissionService();
  }

  /**
   * Get all LHDN submissions
   * @route GET /api/lhdn-submissions
   * @access Private
   */
  async getAllSubmissions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status, submissionType, userId } = req.query;
      const filters = {};
      
      if (status) filters.status = status;
      if (submissionType) filters.submissionType = submissionType;
      if (userId) filters.userId = userId;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { submittedAt: -1 }
      };

      const submissions = await this.lhdnSubmissionService.getAllSubmissions(filters, options);
      return apiResponse.successResponseWithData(res, 'LHDN submissions retrieved successfully.', submissions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get LHDN submission by ID
   * @route GET /api/lhdn-submissions/:id
   * @access Private
   */
  async getSubmissionById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const submission = await this.lhdnSubmissionService.getSubmissionById(req.params.id);
      if (!submission) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponseWithData(res, 'LHDN submission retrieved successfully.', submission);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new LHDN submission
   * @route POST /api/lhdn-submissions
   * @access Private
   */
  async createSubmission(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const submissionData = {
        ...req.body,
        submittedBy: req.user.id
      };

      const submission = await this.lhdnSubmissionService.createSubmission(submissionData);
      return apiResponse.successResponseWithData(res, 'LHDN submission created successfully.', submission);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update LHDN submission
   * @route PUT /api/lhdn-submissions/:id
   * @access Private
   */
  async updateSubmission(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const submission = await this.lhdnSubmissionService.updateSubmission(req.params.id, updateData);
      if (!submission) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponseWithData(res, 'LHDN submission updated successfully.', submission);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete LHDN submission
   * @route DELETE /api/lhdn-submissions/:id
   * @access Private
   */
  async deleteSubmission(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const submission = await this.lhdnSubmissionService.deleteSubmission(req.params.id);
      if (!submission) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponse(res, 'LHDN submission deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get submissions by user
   * @route GET /api/lhdn-submissions/user/:userId
   * @access Private
   */
  async getSubmissionsByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status, submissionType } = req.query;
      const filters = {};
      
      if (status) filters.status = status;
      if (submissionType) filters.submissionType = submissionType;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { submittedAt: -1 }
      };

      const submissions = await this.lhdnSubmissionService.getSubmissionsByUser(req.params.userId, filters, options);
      return apiResponse.successResponseWithData(res, 'User LHDN submissions retrieved successfully.', submissions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Submit to LHDN
   * @route POST /api/lhdn-submissions/:id/submit
   * @access Private
   */
  async submitToLhdn(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const submission = await this.lhdnSubmissionService.submitToLhdn(req.params.id, req.user.id);
      if (!submission) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponseWithData(res, 'Submission sent to LHDN successfully.', submission);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Check submission status
   * @route GET /api/lhdn-submissions/:id/status
   * @access Private
   */
  async checkSubmissionStatus(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const status = await this.lhdnSubmissionService.checkSubmissionStatus(req.params.id);
      if (!status) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponseWithData(res, 'Submission status retrieved successfully.', status);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Retry failed submission
   * @route POST /api/lhdn-submissions/:id/retry
   * @access Private
   */
  async retrySubmission(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const submission = await this.lhdnSubmissionService.retrySubmission(req.params.id, req.user.id);
      if (!submission) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponseWithData(res, 'Submission retry initiated successfully.', submission);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Cancel submission
   * @route POST /api/lhdn-submissions/:id/cancel
   * @access Private
   */
  async cancelSubmission(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { reason } = req.body;
      const submission = await this.lhdnSubmissionService.cancelSubmission(req.params.id, reason, req.user.id);
      if (!submission) {
        return apiResponse.notFoundResponse(res, 'LHDN submission not found.');
      }

      return apiResponse.successResponseWithData(res, 'Submission cancelled successfully.', submission);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get submission statistics
   * @route GET /api/lhdn-submissions/stats
   * @access Private
   */
  async getSubmissionStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, userId, submissionType, groupBy = 'month' } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.submittedAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (submissionType) filters.submissionType = submissionType;

      const stats = await this.lhdnSubmissionService.getSubmissionStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Submission statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Download submission file
   * @route GET /api/lhdn-submissions/:id/download
   * @access Private
   */
  async downloadSubmissionFile(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const fileData = await this.lhdnSubmissionService.getSubmissionFile(req.params.id);
      if (!fileData) {
        return apiResponse.notFoundResponse(res, 'Submission file not found.');
      }

      res.setHeader('Content-Type', fileData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileData.filename}"`);
      return res.send(fileData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get pending submissions
   * @route GET /api/lhdn-submissions/pending
   * @access Private
   */
  async getPendingSubmissions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, submissionType, userId } = req.query;
      const filters = { status: 'pending' };
      
      if (submissionType) filters.submissionType = submissionType;
      if (userId) filters.userId = userId;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { submittedAt: 1 }
      };

      const submissions = await this.lhdnSubmissionService.getAllSubmissions(filters, options);
      return apiResponse.successResponseWithData(res, 'Pending submissions retrieved successfully.', submissions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateSubmissionId = [
  param('id').isMongoId().withMessage('Invalid submission ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateCreateSubmission = [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('submissionType').isIn(['income_tax', 'gst', 'sst', 'payroll_tax', 'withholding_tax']).withMessage('Valid submission type is required'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Valid tax year is required'),
  body('formData').isObject().withMessage('Form data is required'),
  body('submissionData').optional().isObject()
];

const validateUpdateSubmission = [
  body('submissionType').optional().isIn(['income_tax', 'gst', 'sst', 'payroll_tax', 'withholding_tax']).withMessage('Valid submission type is required'),
  body('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid tax year is required'),
  body('formData').optional().isObject(),
  body('submissionData').optional().isObject(),
  body('status').optional().isIn(['draft', 'pending', 'submitted', 'accepted', 'rejected', 'cancelled']).withMessage('Valid status is required')
];

const validateCancelSubmission = [
  body('reason').notEmpty().withMessage('Cancellation reason is required')
];

const validateStatsQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('submissionType').optional().isIn(['income_tax', 'gst', 'sst', 'payroll_tax', 'withholding_tax']).withMessage('Valid submission type is required'),
  query('groupBy').optional().isIn(['day', 'week', 'month', 'year']).withMessage('Valid groupBy parameter is required')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['draft', 'pending', 'submitted', 'accepted', 'rejected', 'cancelled']).withMessage('Valid status is required'),
  query('submissionType').optional().isIn(['income_tax', 'gst', 'sst', 'payroll_tax', 'withholding_tax']).withMessage('Valid submission type is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID')
];

// Create controller instance
const controller = new LhdnSubmissionController();

// Export individual methods
module.exports = {
  createLhdnSubmission: controller.createSubmission.bind(controller),
  getLhdnSubmissions: controller.getAllSubmissions.bind(controller),
  getLhdnSubmission: controller.getSubmissionById.bind(controller),
  updateLhdnSubmission: controller.updateSubmission.bind(controller),
  deleteLhdnSubmission: controller.deleteSubmission.bind(controller),
  getLhdnSubmissionsByUser: controller.getSubmissionsByUser.bind(controller),
  submitToLhdn: controller.submitToLhdn.bind(controller),
  checkSubmissionStatus: controller.checkSubmissionStatus.bind(controller),
  retryLhdnSubmission: controller.retrySubmission.bind(controller),
  cancelLhdnSubmission: controller.cancelSubmission.bind(controller),
  getLhdnSubmissionStats: controller.getSubmissionStats.bind(controller),
  downloadLhdnSubmissionFile: controller.downloadSubmissionFile.bind(controller),
  getPendingLhdnSubmissions: controller.getPendingSubmissions.bind(controller),
  validateSubmissionId,
  validateUserId,
  validateCreateSubmission,
  validateUpdateSubmission,
  validateCancelSubmission,
  validateStatsQuery,
  validatePaginationQuery
};