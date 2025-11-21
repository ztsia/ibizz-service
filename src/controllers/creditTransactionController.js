const { body, param, query, validationResult } = require('express-validator');
const CreditTransactionService = require('../services/creditTransactionService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all credit transaction records
const getCreditTransactions = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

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
      limit: parseInt(limit)
    };

    const result = await CreditTransactionService.getAllCreditTransactions(filters, options);
    return ApiResponse.success(res, 'Credit transaction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting credit transaction records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get credit transaction record by ID
const getCreditTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const transaction = await CreditTransactionService.getCreditTransactionById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!transaction) {
      return ApiResponse.error(res, 'Credit transaction record not found', 404);
    }

    return ApiResponse.success(res, 'Credit transaction record retrieved successfully', transaction);
  } catch (error) {
    console.error('Error getting credit transaction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new credit transaction record
const createCreditTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const transactionData = {
      ...req.body,
      createdBy: req.user.id
    };

    const transaction = await CreditTransactionService.createCreditTransaction(transactionData);
    return ApiResponse.success(res, 'Credit transaction record created successfully', transaction, 201);
  } catch (error) {
    console.error('Error creating credit transaction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update credit transaction record
const updateCreditTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const transaction = await CreditTransactionService.updateCreditTransaction(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!transaction) {
      return ApiResponse.error(res, 'Credit transaction record not found', 404);
    }

    return ApiResponse.success(res, 'Credit transaction record updated successfully', transaction);
  } catch (error) {
    console.error('Error updating credit transaction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete credit transaction record
const deleteCreditTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await CreditTransactionService.deleteCreditTransaction(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Credit transaction record not found', 404);
    }

    return ApiResponse.success(res, 'Credit transaction record deleted successfully');
  } catch (error) {
    console.error('Error deleting credit transaction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get credit transactions by user
const getCreditTransactionsByUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, transactionType, status } = req.query;
    const filters = { userId: req.params.userId };
    
    if (transactionType) filters.transactionType = transactionType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await CreditTransactionService.getAllCreditTransactions(filters, options);
    return ApiResponse.success(res, 'Credit transaction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting credit transactions by user:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get credit transactions by type
const getCreditTransactionsByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { transactionType: req.params.transactionType };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await CreditTransactionService.getAllCreditTransactions(filters, options);
    return ApiResponse.success(res, 'Credit transaction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting credit transactions by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Process credit transaction
const processCreditTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const result = await CreditTransactionService.processCreditTransaction(
      req.params.id,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'Credit transaction record not found', 404);
    }

    return ApiResponse.success(res, 'Credit transaction processed successfully', result);
  } catch (error) {
    console.error('Error processing credit transaction:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Process credit purchase
const processCreditPurchase = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const purchaseData = {
      ...req.body,
      purchasedBy: req.user.id
    };

    const result = await CreditTransactionService.processCreditPurchase(
      purchaseData,
      req.user.id
    );

    return ApiResponse.success(res, 'Credit purchase processed successfully', result);
  } catch (error) {
    console.error('Error processing credit purchase:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Refund credit transaction
const refundCreditTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const refundData = {
      ...req.body,
      refundedBy: req.user.id
    };

    const result = await CreditTransactionService.refundCreditTransaction(
      req.params.id,
      refundData,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'Credit transaction record not found', 404);
    }

    return ApiResponse.success(res, 'Credit transaction refunded successfully', result);
  } catch (error) {
    console.error('Error refunding credit transaction:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get credit transaction statistics
const getCreditTransactionStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { userId, transactionType, status, startDate, endDate } = req.query;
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

    const statistics = await CreditTransactionService.getCreditTransactionStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting credit transaction statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateCreditTransactionCreation = [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('transactionType').notEmpty().withMessage('Transaction type is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('description').notEmpty().withMessage('Description is required')
];

const validateCreditTransactionUpdate = [
  param('id').isMongoId().withMessage('Invalid credit transaction ID'),
  body('transactionType').optional().notEmpty().withMessage('Transaction type cannot be empty'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty')
];

const validateCreditTransactionId = [
  param('id').isMongoId().withMessage('Invalid credit transaction ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateTransactionType = [
  param('transactionType').notEmpty().withMessage('Transaction type is required')
];

const validateProcessing = [
  param('id').isMongoId().withMessage('Invalid credit transaction ID')
];

const validateRefund = [
  param('id').isMongoId().withMessage('Invalid credit transaction ID'),
  body('refundAmount').isFloat({ min: 0 }).withMessage('Refund amount must be a positive number'),
  body('refundReason').notEmpty().withMessage('Refund reason is required')
];

module.exports = {
  createCreditTransaction,
  getCreditTransactions,
  getCreditTransaction,
  updateCreditTransaction,
  deleteCreditTransaction,
  getCreditTransactionsByUser,
  getCreditTransactionsByType,
  processCreditTransaction,
  processCreditPurchase,
  refundCreditTransaction,
  getCreditTransactionStatistics,
  validateCreditTransactionCreation,
  validateCreditTransactionUpdate,
  validateCreditTransactionId,
  validateUserId,
  validateTransactionType,
  validateProcessing,
  validateRefund
};