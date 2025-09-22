const { body, param, query, validationResult } = require('express-validator');
const UserCreditHistoryService = require('../services/userCreditHistoryService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * User Credit History Controller
 * Handles user credit history operations
 */
class UserCreditHistoryController {
  constructor() {
    this.userCreditHistoryService = new UserCreditHistoryService();
  }

  /**
   * Get all user credit histories
   * @route GET /api/user-credit-histories
   * @access Private (Admin only)
   */
  async getAllCreditHistories(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, transactionType, userId, startDate, endDate } = req.query;
      const filters = {};
      
      if (transactionType) filters.transactionType = transactionType;
      if (userId) filters.userId = userId;
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const creditHistories = await this.userCreditHistoryService.getAllCreditHistories(filters, options);
      return apiResponse.successResponseWithData(res, 'User credit histories retrieved successfully.', creditHistories);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get user credit history by ID
   * @route GET /api/user-credit-histories/:id
   * @access Private
   */
  async getCreditHistoryById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const creditHistory = await this.userCreditHistoryService.getCreditHistoryById(req.params.id);
      if (!creditHistory) {
        return apiResponse.notFoundResponse(res, 'User credit history not found.');
      }

      return apiResponse.successResponseWithData(res, 'User credit history retrieved successfully.', creditHistory);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new user credit history
   * @route POST /api/user-credit-histories
   * @access Private (System only)
   */
  async createCreditHistory(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const creditHistoryData = {
        ...req.body,
        createdBy: req.user.id
      };

      const creditHistory = await this.userCreditHistoryService.createCreditHistory(creditHistoryData);
      return apiResponse.successResponseWithData(res, 'User credit history created successfully.', creditHistory);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update user credit history
   * @route PUT /api/user-credit-histories/:id
   * @access Private (Admin only)
   */
  async updateCreditHistory(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const creditHistory = await this.userCreditHistoryService.updateCreditHistory(req.params.id, updateData);
      if (!creditHistory) {
        return apiResponse.notFoundResponse(res, 'User credit history not found.');
      }

      return apiResponse.successResponseWithData(res, 'User credit history updated successfully.', creditHistory);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete user credit history
   * @route DELETE /api/user-credit-histories/:id
   * @access Private (Admin only)
   */
  async deleteCreditHistory(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const creditHistory = await this.userCreditHistoryService.deleteCreditHistory(req.params.id);
      if (!creditHistory) {
        return apiResponse.notFoundResponse(res, 'User credit history not found.');
      }

      return apiResponse.successResponse(res, 'User credit history deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get credit histories by user
   * @route GET /api/user-credit-histories/user/:userId
   * @access Private
   */
  async getCreditHistoriesByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, transactionType, startDate, endDate } = req.query;
      const filters = {};
      
      if (transactionType) filters.transactionType = transactionType;
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const creditHistories = await this.userCreditHistoryService.getCreditHistoriesByUser(
        req.params.userId,
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'User credit histories retrieved successfully.', creditHistories);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get user credit balance
   * @route GET /api/user-credit-histories/user/:userId/balance
   * @access Private
   */
  async getUserCreditBalance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const balance = await this.userCreditHistoryService.getUserCreditBalance(req.params.userId);
      return apiResponse.successResponseWithData(res, 'User credit balance retrieved successfully.', balance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Add credits to user
   * @route POST /api/user-credit-histories/user/:userId/add-credits
   * @access Private (Admin only)
   */
  async addCredits(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { amount, description, referenceId } = req.body;
      const creditHistory = await this.userCreditHistoryService.addCredits(
        req.params.userId,
        amount,
        description,
        referenceId,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'Credits added successfully.', creditHistory);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Deduct credits from user
   * @route POST /api/user-credit-histories/user/:userId/deduct-credits
   * @access Private
   */
  async deductCredits(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { amount, description, referenceId } = req.body;
      const creditHistory = await this.userCreditHistoryService.deductCredits(
        req.params.userId,
        amount,
        description,
        referenceId,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'Credits deducted successfully.', creditHistory);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Transfer credits between users
   * @route POST /api/user-credit-histories/transfer
   * @access Private
   */
  async transferCredits(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { fromUserId, toUserId, amount, description } = req.body;
      const result = await this.userCreditHistoryService.transferCredits(
        fromUserId,
        toUserId,
        amount,
        description,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'Credits transferred successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get credit usage statistics
   * @route GET /api/user-credit-histories/stats
   * @access Private (Admin only)
   */
  async getCreditStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, userId, transactionType, groupBy = 'day' } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (transactionType) filters.transactionType = transactionType;

      const stats = await this.userCreditHistoryService.getCreditStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Credit statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get top credit users
   * @route GET /api/user-credit-histories/top-users
   * @access Private (Admin only)
   */
  async getTopCreditUsers(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { limit = 10, period = 'month', type = 'balance' } = req.query;
      const topUsers = await this.userCreditHistoryService.getTopCreditUsers(
        parseInt(limit),
        period,
        type
      );
      
      return apiResponse.successResponseWithData(res, 'Top credit users retrieved successfully.', topUsers);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get credit transaction summary
   * @route GET /api/user-credit-histories/user/:userId/summary
   * @access Private
   */
  async getCreditSummary(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { period = 'month' } = req.query;
      const summary = await this.userCreditHistoryService.getCreditSummary(req.params.userId, period);
      return apiResponse.successResponseWithData(res, 'Credit summary retrieved successfully.', summary);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Export credit history
   * @route GET /api/user-credit-histories/export
   * @access Private (Admin only)
   */
  async exportCreditHistory(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'csv', startDate, endDate, userId, transactionType } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (transactionType) filters.transactionType = transactionType;

      const exportData = await this.userCreditHistoryService.exportCreditHistory(filters, format);
      if (!exportData) {
        return apiResponse.notFoundResponse(res, 'No credit history found for export.');
      }

      res.setHeader('Content-Type', exportData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      return res.send(exportData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Reverse credit transaction
   * @route POST /api/user-credit-histories/:id/reverse
   * @access Private (Admin only)
   */
  async reverseCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { reason } = req.body;
      const result = await this.userCreditHistoryService.reverseCreditTransaction(
        req.params.id,
        reason,
        req.user.id
      );
      
      if (!result) {
        return apiResponse.notFoundResponse(res, 'Credit history not found.');
      }

      return apiResponse.successResponseWithData(res, 'Credit transaction reversed successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get credit expiry report
   * @route GET /api/user-credit-histories/expiry-report
   * @access Private (Admin only)
   */
  async getCreditExpiryReport(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { days = 30, page = 1, limit = 10 } = req.query;
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { expiryDate: 1 }
      };

      const expiryReport = await this.userCreditHistoryService.getCreditExpiryReport(
        parseInt(days),
        options
      );
      
      return apiResponse.successResponseWithData(res, 'Credit expiry report retrieved successfully.', expiryReport);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateCreditHistoryId = [
  param('id').isMongoId().withMessage('Invalid credit history ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateCreateCreditHistory = [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('transactionType').isIn(['credit', 'debit', 'transfer_in', 'transfer_out', 'purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('description').notEmpty().withMessage('Description is required'),
  body('referenceId').optional().isString().withMessage('Reference ID must be a string'),
  body('expiryDate').optional().isISO8601().withMessage('Valid expiry date is required')
];

const validateUpdateCreditHistory = [
  body('transactionType').optional().isIn(['credit', 'debit', 'transfer_in', 'transfer_out', 'purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required'),
  body('amount').optional().isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty'),
  body('referenceId').optional().isString().withMessage('Reference ID must be a string'),
  body('expiryDate').optional().isISO8601().withMessage('Valid expiry date is required')
];

const validateAddCredits = [
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('description').notEmpty().withMessage('Description is required'),
  body('referenceId').optional().isString().withMessage('Reference ID must be a string')
];

const validateDeductCredits = [
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('description').notEmpty().withMessage('Description is required'),
  body('referenceId').optional().isString().withMessage('Reference ID must be a string')
];

const validateTransferCredits = [
  body('fromUserId').isMongoId().withMessage('Valid from user ID is required'),
  body('toUserId').isMongoId().withMessage('Valid to user ID is required'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('description').notEmpty().withMessage('Description is required')
];

const validateReverseCreditTransaction = [
  body('reason').notEmpty().withMessage('Reason for reversal is required')
];

const validateStatsQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('transactionType').optional().isIn(['credit', 'debit', 'transfer_in', 'transfer_out', 'purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required'),
  query('groupBy').optional().isIn(['hour', 'day', 'week', 'month']).withMessage('Valid groupBy parameter is required')
];

const validateTopUsersQuery = [
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('period').optional().isIn(['day', 'week', 'month', 'year']).withMessage('Valid period is required'),
  query('type').optional().isIn(['balance', 'earned', 'spent']).withMessage('Valid type is required')
];

const validateSummaryQuery = [
  query('period').optional().isIn(['day', 'week', 'month', 'year']).withMessage('Valid period is required')
];

const validateExportQuery = [
  query('format').optional().isIn(['csv', 'excel', 'json']).withMessage('Valid export format is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('transactionType').optional().isIn(['credit', 'debit', 'transfer_in', 'transfer_out', 'purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required')
];

const validateExpiryReportQuery = [
  query('days').optional().isInt({ min: 1 }).withMessage('Days must be a positive integer'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('transactionType').optional().isIn(['credit', 'debit', 'transfer_in', 'transfer_out', 'purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

// Create controller instance
const controller = new UserCreditHistoryController();

// Export individual methods
module.exports = {
  createUserCreditHistory: controller.createCreditHistory.bind(controller),
  getUserCreditHistories: controller.getAllCreditHistories.bind(controller),
  getUserCreditHistory: controller.getCreditHistoryById.bind(controller),
  updateUserCreditHistory: controller.updateCreditHistory.bind(controller),
  deleteUserCreditHistory: controller.deleteCreditHistory.bind(controller),
  getUserCreditHistoryByUser: controller.getCreditHistoriesByUser.bind(controller),
  getUserCreditHistoryByType: (req, res) => res.status(501).json({ success: false, message: 'Method not implemented' }),
  calculateUserCreditBalance: controller.getUserCreditBalance.bind(controller),
  exportUserCreditHistory: controller.exportCreditHistory.bind(controller),
  getUserCreditHistoryStatistics: (req, res) => res.status(501).json({ success: false, message: 'Method not implemented' }),
  validateCreditHistoryId,
  validateUserId,
  validateCreateCreditHistory,
  validateUpdateCreditHistory,
  validateAddCredits,
  validateDeductCredits,
  validateTransferCredits,
  validateReverseCreditTransaction,
  validateStatsQuery,
  validateTopUsersQuery,
  validateSummaryQuery,
  validateExportQuery,
  validateExpiryReportQuery,
  validatePaginationQuery
};