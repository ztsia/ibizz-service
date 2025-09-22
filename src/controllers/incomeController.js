const { body, param, query, validationResult } = require('express-validator');
const IncomeService = require('../services/incomeService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all income records
const getIncomes = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, clientId, incomeType, taxYear } = req.query;
    const filters = {};
    
    if (clientId) filters.clientId = clientId;
    if (incomeType) filters.incomeType = incomeType;
    if (taxYear) filters.taxYear = parseInt(taxYear);

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await IncomeService.getAllIncomes(filters, options);
    return ApiResponse.success(res, 'Income records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting income records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get income record by ID
const getIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const income = await IncomeService.getIncomeById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!income) {
      return ApiResponse.error(res, 'Income record not found', 404);
    }

    return ApiResponse.success(res, 'Income record retrieved successfully', income);
  } catch (error) {
    console.error('Error getting income record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new income record
const createIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const incomeData = {
      ...req.body,
      createdBy: req.user.id
    };

    const income = await IncomeService.createIncome(incomeData);
    return ApiResponse.success(res, 'Income record created successfully', income, 201);
  } catch (error) {
    console.error('Error creating income record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update income record
const updateIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const income = await IncomeService.updateIncome(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!income) {
      return ApiResponse.error(res, 'Income record not found', 404);
    }

    return ApiResponse.success(res, 'Income record updated successfully', income);
  } catch (error) {
    console.error('Error updating income record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete income record
const deleteIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await IncomeService.deleteIncome(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Income record not found', 404);
    }

    return ApiResponse.success(res, 'Income record deleted successfully');
  } catch (error) {
    console.error('Error deleting income record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get income records by client
const getIncomesByClient = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { clientId: req.params.clientId };

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await IncomeService.getIncomesByClient(
      req.params.clientId,
      options,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Income records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting income records by client:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get income records by type
const getIncomesByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await IncomeService.getIncomesByType(
      req.user.id,
      req.params.incomeType,
      options
    );

    return ApiResponse.success(res, 'Income records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting income records by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get income records by year
const getIncomesByYear = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await IncomeService.getIncomesByYear(
      req.user.id,
      parseInt(req.params.taxYear),
      options
    );

    return ApiResponse.success(res, 'Income records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting income records by year:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Calculate total income
const calculateTotalIncome = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const totalIncome = await IncomeService.calculateTotalIncome(
      req.body.clientId,
      req.body.taxYear,
      req.body.incomeTypes,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Total income calculated successfully', totalIncome);
  } catch (error) {
    console.error('Error calculating total income:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get income statistics
const getIncomeStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { taxYear, clientId } = req.query;
    const filters = {};
    
    if (taxYear) filters.taxYear = parseInt(taxYear);
    if (clientId) filters.clientId = clientId;

    const statistics = await IncomeService.getIncomeSummary(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting income statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateIncomeCreation = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('incomeType').notEmpty().withMessage('Income type is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateIncomeUpdate = [
  param('id').isMongoId().withMessage('Invalid income ID'),
  body('incomeType').optional().notEmpty().withMessage('Income type cannot be empty'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateIncomeId = [
  param('id').isMongoId().withMessage('Invalid income ID')
];

const validateClientId = [
  param('clientId').isMongoId().withMessage('Invalid client ID')
];

const validateIncomeType = [
  param('incomeType').notEmpty().withMessage('Income type is required')
];

const validateTaxYear = [
  param('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateCalculateTotalIncome = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
  body('incomeTypes').optional().isArray().withMessage('Income types must be an array')
];

module.exports = {
  createIncome,
  getIncomes,
  getIncome,
  updateIncome,
  deleteIncome,
  getIncomesByClient,
  getIncomesByType,
  getIncomesByYear,
  calculateTotalIncome,
  getIncomeStatistics,
  validateIncomeCreation,
  validateIncomeUpdate,
  validateIncomeId,
  validateClientId,
  validateIncomeType,
  validateTaxYear,
  validateCalculateTotalIncome
};