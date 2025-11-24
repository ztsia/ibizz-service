const { body, param, query, validationResult } = require('express-validator');
const FinancialStatementService = require('../services/financialStatementService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all financial statement records
const getFinancialStatements = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, companyId, statementType, financialYear } = req.query;
    const filters = {};
    
    if (companyId) filters.companyId = companyId;
    if (statementType) filters.statementType = statementType;
    if (financialYear) filters.financialYear = parseInt(financialYear);

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await FinancialStatementService.getFinancialStatements(filters, options, req.user);
    return ApiResponse.success(res, 'Financial statement records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting financial statement records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get financial statement record by ID
const getFinancialStatement = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const statement = await FinancialStatementService.getFinancialStatementById(
      req.params.id,
      req.user
    );

    if (!statement) {
      return ApiResponse.error(res, 'Financial statement record not found', 404);
    }

    return ApiResponse.success(res, 'Financial statement record retrieved successfully', statement);
  } catch (error) {
    console.error('Error getting financial statement record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new financial statement record
const createFinancialStatement = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const statement = await FinancialStatementService.createFinancialStatement(
      req.body,
      req.user
    );
    return ApiResponse.success(res, 'Financial statement record created successfully', statement, 201);
  } catch (error) {
    console.error('Error creating financial statement record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update financial statement record
const updateFinancialStatement = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const statement = await FinancialStatementService.updateFinancialStatement(
      req.params.id,
      req.body,
      req.user
    );

    if (!statement) {
      return ApiResponse.error(res, 'Financial statement record not found', 404);
    }

    return ApiResponse.success(res, 'Financial statement record updated successfully', statement);
  } catch (error) {
    console.error('Error updating financial statement record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete financial statement record
const deleteFinancialStatement = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await FinancialStatementService.deleteFinancialStatement(
      req.params.id,
      req.user
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Financial statement record not found', 404);
    }

    return ApiResponse.success(res, 'Financial statement record deleted successfully');
  } catch (error) {
    console.error('Error deleting financial statement record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get financial statements by company
const getFinancialStatementsByCompany = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { companyId: req.params.companyId };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await FinancialStatementService.getFinancialStatements(
      filters,
      options,
      req.user
    );

    return ApiResponse.success(res, 'Financial statement records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting financial statements by company:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get financial statements by year
const getFinancialStatementsByYear = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { financialYear: parseInt(req.params.financialYear) };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await FinancialStatementService.getFinancialStatements(
      filters,
      options,
      req.user
    );

    return ApiResponse.success(res, 'Financial statement records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting financial statements by year:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get financial statements by type
const getFinancialStatementsByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { statementType: req.params.statementType };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await FinancialStatementService.getFinancialStatements(
      filters,
      options,
      req.user
    );

    return ApiResponse.success(res, 'Financial statement records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting financial statements by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate financial statement
const validateFinancialStatement = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    // Mock validation logic - replace with actual validation service
    const validationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      validatedAt: new Date()
    };

    return ApiResponse.success(res, 'Financial statement validation completed', validationResult);
  } catch (error) {
    console.error('Error validating financial statement:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Generate financial report
const generateFinancialReport = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    // Mock report generation logic - replace with actual report service
    const report = {
      reportId: `RPT-${Date.now()}`,
      generatedAt: new Date(),
      reportType: req.body.reportType || 'comprehensive',
      status: 'generated'
    };

    return ApiResponse.success(res, 'Financial report generated successfully', report);
  } catch (error) {
    console.error('Error generating financial report:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get financial statement statistics
const getFinancialStatementStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { companyId, statementType, financialYear } = req.query;
    const filters = {};
    
    if (companyId) filters.companyId = companyId;
    if (statementType) filters.statementType = statementType;
    if (financialYear) filters.financialYear = parseInt(financialYear);

    // Mock statistics - replace with actual service call
    const statistics = {
      totalStatements: 0,
      byType: {},
      byYear: {},
      byCompany: {},
      lastUpdated: new Date()
    };

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting financial statement statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateFinancialStatementCreation = [
  body('companyId').isMongoId().withMessage('Valid company ID is required'),
  body('statementType').notEmpty().withMessage('Statement type is required'),
  body('financialYear').isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required'),
  body('statementDate').isISO8601().withMessage('Statement date must be a valid date')
];

const validateFinancialStatementUpdate = [
  param('id').isMongoId().withMessage('Invalid financial statement ID'),
  body('statementType').optional().notEmpty().withMessage('Statement type cannot be empty'),
  body('financialYear').optional().isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required'),
  body('statementDate').optional().isISO8601().withMessage('Statement date must be a valid date')
];

const validateFinancialStatementId = [
  param('id').isMongoId().withMessage('Invalid financial statement ID')
];

const validateCompanyId = [
  param('companyId').isMongoId().withMessage('Invalid company ID')
];

const validateFinancialYear = [
  param('financialYear').isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required')
];

const validateStatementType = [
  param('statementType').notEmpty().withMessage('Statement type is required')
];

const validateReportGeneration = [
  body('reportType').notEmpty().withMessage('Report type is required'),
  body('companyId').optional().isMongoId().withMessage('Valid company ID is required'),
  body('financialYear').optional().isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required')
];

module.exports = {
  createFinancialStatement,
  getFinancialStatements,
  getFinancialStatement,
  updateFinancialStatement,
  deleteFinancialStatement,
  getFinancialStatementsByCompany,
  getFinancialStatementsByYear,
  getFinancialStatementsByType,
  validateFinancialStatement,
  generateFinancialReport,
  getFinancialStatementStatistics,
  validateFinancialStatementCreation,
  validateFinancialStatementUpdate,
  validateFinancialStatementId,
  validateCompanyId,
  validateFinancialYear,
  validateStatementType,
  validateReportGeneration
};