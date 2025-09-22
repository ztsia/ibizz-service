const { body, param, query, validationResult } = require('express-validator');
const CreditTransactionService = require('../services/creditTransactionService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Credit Transaction Controller
 * Handles all credit transaction related operations
 */
class CreditTransactionController {
  /**
   * Get all credit transactions with pagination and filtering
   * @route GET /api/credit-transactions
   * @access Private
   */
  static async getAllCreditTransactions(req, res) {
    try {
      const { page = 1, limit = 10, userId, transactionType, status, startDate, endDate } = req.query;
      
      const filters = {};
      if (userId) filters.userId = userId;
      if (transactionType) filters.transactionType = transactionType;
      if (status) filters.status = status;
      if (startDate && endDate) {
        filters.transactionDate = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { transactionDate: -1 }
      };
      
      const result = await CreditTransactionService.getAllCreditTransactions(filters, options);
      
      return apiResponse.success(res, result, 'Credit transactions retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get credit transaction by ID
   * @route GET /api/credit-transactions/:id
   * @access Private
   */
  static async getCreditTransactionById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const transaction = await CreditTransactionService.getCreditTransactionById(req.params.id);
      
      if (!transaction) {
        return apiResponse.notFound(res, 'Credit transaction not found');
      }
      
      return apiResponse.success(res, transaction, 'Credit transaction retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Create new credit transaction
   * @route POST /api/credit-transactions
   * @access Private
   */
  static async createCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const transactionData = {
        ...req.body,
        createdBy: req.user.id
      };
      
      const transaction = await CreditTransactionService.createCreditTransaction(transactionData);
      
      return apiResponse.created(res, transaction, 'Credit transaction created successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Update credit transaction
   * @route PUT /api/credit-transactions/:id
   * @access Private
   */
  static async updateCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };
      
      const transaction = await CreditTransactionService.updateCreditTransaction(req.params.id, updateData);
      
      if (!transaction) {
        return apiResponse.notFound(res, 'Credit transaction not found');
      }
      
      return apiResponse.success(res, transaction, 'Credit transaction updated successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Delete credit transaction
   * @route DELETE /api/credit-transactions/:id
   * @access Private
   */
  static async deleteCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const result = await CreditTransactionService.deleteCreditTransaction(req.params.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'Credit transaction not found');
      }
      
      return apiResponse.success(res, null, 'Credit transaction deleted successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get credit transactions by user
   * @route GET /api/credit-transactions/user/:userId
   * @access Private
   */
  static async getCreditTransactionsByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { page = 1, limit = 10, transactionType, status } = req.query;
      const filters = {};
      if (transactionType) filters.transactionType = transactionType;
      if (status) filters.status = status;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { transactionDate: -1 }
      };
      
      const result = await CreditTransactionService.getCreditTransactionsByUser(req.params.userId, filters, options);
      
      return apiResponse.success(res, result, 'User credit transactions retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Process credit transaction
   * @route POST /api/credit-transactions/:id/process
   * @access Private
   */
  static async processCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const result = await CreditTransactionService.processCreditTransaction(req.params.id, req.user.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'Credit transaction not found');
      }
      
      return apiResponse.success(res, result, 'Credit transaction processed successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Cancel credit transaction
   * @route POST /api/credit-transactions/:id/cancel
   * @access Private
   */
  static async cancelCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { reason } = req.body;
      const result = await CreditTransactionService.cancelCreditTransaction(req.params.id, reason, req.user.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'Credit transaction not found');
      }
      
      return apiResponse.success(res, result, 'Credit transaction cancelled successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get credit transaction statistics
   * @route GET /api/credit-transactions/stats
   * @access Private
   */
  static async getCreditTransactionStats(req, res) {
    try {
      const { userId, startDate, endDate, groupBy } = req.query;
      
      const filters = {};
      if (userId) filters.userId = userId;
      if (startDate && endDate) {
        filters.transactionDate = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      
      const stats = await CreditTransactionService.getCreditTransactionStats(filters, groupBy);
      
      return apiResponse.success(res, stats, 'Credit transaction statistics retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get pending transactions
   * @route GET /api/credit-transactions/pending
   * @access Private
   */
  static async getPendingTransactions(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { transactionDate: 1 }
      };
      
      const result = await CreditTransactionService.getPendingTransactions(options);
      
      return apiResponse.success(res, result, 'Pending credit transactions retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Refund credit transaction
   * @route POST /api/credit-transactions/:id/refund
   * @access Private
   */
  static async refundCreditTransaction(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { amount, reason } = req.body;
      const result = await CreditTransactionService.refundCreditTransaction(req.params.id, amount, reason, req.user.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'Credit transaction not found');
      }
      
      return apiResponse.success(res, result, 'Credit transaction refunded successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }
}

// Validation middleware
CreditTransactionController.validateCreate = [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('transactionType').isIn(['purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('currency').notEmpty().withMessage('Currency is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('referenceNumber').optional().notEmpty().withMessage('Reference number cannot be empty')
];

CreditTransactionController.validateUpdate = [
  param('id').isMongoId().withMessage('Valid transaction ID is required'),
  body('transactionType').optional().isIn(['purchase', 'refund', 'bonus', 'penalty']).withMessage('Valid transaction type is required'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('currency').optional().notEmpty().withMessage('Currency cannot be empty'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty')
];

CreditTransactionController.validateId = [
  param('id').isMongoId().withMessage('Valid transaction ID is required')
];

CreditTransactionController.validateUserId = [
  param('userId').isMongoId().withMessage('Valid user ID is required')
];

CreditTransactionController.validateRefund = [
  param('id').isMongoId().withMessage('Valid transaction ID is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Refund amount must be a positive number'),
  body('reason').notEmpty().withMessage('Refund reason is required')
];

CreditTransactionController.validateCancel = [
  param('id').isMongoId().withMessage('Valid transaction ID is required'),
  body('reason').optional().notEmpty().withMessage('Cancellation reason cannot be empty')
];

module.exports = CreditTransactionController;