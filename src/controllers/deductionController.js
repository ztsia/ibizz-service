const { body, param, query, validationResult } = require('express-validator');
const DeductionService = require('../services/deductionService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all deduction records
const getDeductions = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, clientId, deductionType, taxYear } = req.query;
    const filters = {};
    
    if (clientId) filters.clientId = clientId;
    if (deductionType) filters.deductionType = deductionType;
    if (taxYear) filters.taxYear = parseInt(taxYear);

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await DeductionService.getAllDeductions(filters, options);
    return ApiResponse.success(res, 'Deduction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting deduction records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get deduction record by ID
const getDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deduction = await DeductionService.getDeductionById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!deduction) {
      return ApiResponse.error(res, 'Deduction record not found', 404);
    }

    return ApiResponse.success(res, 'Deduction record retrieved successfully', deduction);
  } catch (error) {
    console.error('Error getting deduction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new deduction record
const createDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deductionData = {
      ...req.body,
      createdBy: req.user.id
    };

    const deduction = await DeductionService.createDeduction(deductionData);
    return ApiResponse.success(res, 'Deduction record created successfully', deduction, 201);
  } catch (error) {
    console.error('Error creating deduction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update deduction record
const updateDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const deduction = await DeductionService.updateDeduction(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!deduction) {
      return ApiResponse.error(res, 'Deduction record not found', 404);
    }

    return ApiResponse.success(res, 'Deduction record updated successfully', deduction);
  } catch (error) {
    console.error('Error updating deduction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete deduction record
const deleteDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await DeductionService.deleteDeduction(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Deduction record not found', 404);
    }

    return ApiResponse.success(res, 'Deduction record deleted successfully');
  } catch (error) {
    console.error('Error deleting deduction record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get deduction records by client
const getDeductionsByClient = async (req, res) => {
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

    const result = await DeductionService.getDeductionsByClient(
      req.params.clientId,
      options,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Deduction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting deduction records by client:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get deduction records by type
const getDeductionsByType = async (req, res) => {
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

    const result = await DeductionService.getDeductionsByType(
      req.user.id,
      req.params.deductionType,
      options
    );

    return ApiResponse.success(res, 'Deduction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting deduction records by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get deduction records by year
const getDeductionsByYear = async (req, res) => {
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

    const result = await DeductionService.getDeductionsByYear(
      req.user.id,
      parseInt(req.params.taxYear),
      options
    );

    return ApiResponse.success(res, 'Deduction records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting deduction records by year:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Calculate total deductions
const calculateTotalDeductions = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const totalDeductions = await DeductionService.calculateTotalDeductions(
      req.body.clientId,
      req.body.taxYear,
      req.body.deductionTypes,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Total deductions calculated successfully', totalDeductions);
  } catch (error) {
    console.error('Error calculating total deductions:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get deduction statistics
const getDeductionStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { taxYear, clientId } = req.query;
    const filters = {};
    
    if (taxYear) filters.taxYear = parseInt(taxYear);
    if (clientId) filters.clientId = clientId;

    const statistics = await DeductionService.getDeductionSummary(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting deduction statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate deduction
const validateDeduction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await DeductionService.validateDeduction(
      req.body,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Deduction validation completed', validationResult);
  } catch (error) {
    console.error('Error validating deduction:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateDeductionCreation = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('deductionType').notEmpty().withMessage('Deduction type is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateDeductionUpdate = [
  param('id').isMongoId().withMessage('Invalid deduction ID'),
  body('deductionType').optional().notEmpty().withMessage('Deduction type cannot be empty'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateDeductionId = [
  param('id').isMongoId().withMessage('Invalid deduction ID')
];

const validateClientId = [
  param('clientId').isMongoId().withMessage('Invalid client ID')
];

const validateDeductionType = [
  param('deductionType').notEmpty().withMessage('Deduction type is required')
];

const validateTaxYear = [
  param('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateCalculateTotalDeductions = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
  body('deductionTypes').optional().isArray().withMessage('Deduction types must be an array')
];

module.exports = {
  createDeduction,
  getDeductions,
  getDeduction,
  updateDeduction,
  deleteDeduction,
  getDeductionsByClient,
  getDeductionsByType,
  getDeductionsByYear,
  calculateTotalDeductions,
  getDeductionStatistics,
  validateDeduction,
  validateDeductionCreation,
  validateDeductionUpdate,
  validateDeductionId,
  validateClientId,
  validateDeductionType,
  validateTaxYear,
  validateCalculateTotalDeductions
};