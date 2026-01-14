const TaxFilingService = require('../services/taxFilingService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Create new tax filing
 * @route   POST /api/tax-filings
 * @access  Private
 */
const createTaxFiling = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const taxFiling = await TaxFilingService.createTaxFiling(req.body, req.user.id);
    return ApiResponse.created(res, taxFiling, 'Tax filing created successfully');
  } catch (error) {
    // Handle validation errors
    if (error.message === 'CLIENT_ID_REQUIRED') {
      return ApiResponse.error(res, ERROR_CODES.REQUIRED_FIELD_MISSING, 'Client ID is required');
    }
    if (error.message === 'TAX_YEAR_REQUIRED') {
      return ApiResponse.error(res, ERROR_CODES.REQUIRED_FIELD_MISSING, 'Tax year is required');
    }
    if (error.message === 'FILING_TYPE_REQUIRED') {
      return ApiResponse.error(res, ERROR_CODES.REQUIRED_FIELD_MISSING, 'Filing type is required');
    }
    // Handle resource errors
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'TAX_FILING_ALREADY_EXISTS') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, 'Tax filing for this client and year already exists');
    }
    throw error;
  }
});

/**
 * @desc    Get all tax filings
 * @route   GET /api/tax-filings
 * @access  Private
 */
const getTaxFilings = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    clientId: req.query.clientId,
    taxYear: req.query.taxYear,
    filingType: req.query.filingType,
    filingStatus: req.query.filingStatus,
    submissionStatus: req.query.submissionStatus,
    search: req.query.search,
    clientName: req.query.clientName
  };

  const pagination = { page, limit };

  const result = await TaxFilingService.getTaxFilings(filters, pagination, req.user.role, req.user.id);

  return ApiResponse.paginated(res, result.taxFilings, result.pagination, 'Tax filings retrieved successfully');
});

/**
 * @desc    Get single tax filing
 * @route   GET /api/tax-filings/:id
 * @access  Private
 */
const getTaxFiling = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const taxFiling = await TaxFilingService.getTaxFilingById(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, taxFiling, 'Tax filing retrieved successfully');
  } catch (error) {
    if (error.message === 'TAX_FILING_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Tax filing not found');
    }
    throw error;
  }
});

/**
 * @desc    Update tax filing
 * @route   PUT /api/tax-filings/:id
 * @access  Private
 */
const updateTaxFiling = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const taxFiling = await TaxFilingService.updateTaxFiling(req.params.id, req.body, req.user.role, req.user.id);
    return ApiResponse.success(res, taxFiling, 'Tax filing updated successfully');
  } catch (error) {
    if (error.message === 'TAX_FILING_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Tax filing not found');
    }
    if (error.message === 'TAX_FILING_ALREADY_SUBMITTED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot update submitted tax filing');
    }
    if (error.message === 'CLIENT_ID_CANNOT_BE_UPDATED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Client ID cannot be updated');
    }
    if (error.message === 'TAX_YEAR_CANNOT_BE_UPDATED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Tax year cannot be updated');
    }
    if (error.message === 'CLIENT_ID_MISMATCH') {
      return ApiResponse.error(res, ERROR_CODES.VALIDATION_ERROR, 'Client ID in update data does not match the tax filing\'s client ID');
    }
    throw error;
  }
});

/**
 * @desc    Delete tax filing
 * @route   DELETE /api/tax-filings/:id
 * @access  Private
 */
const deleteTaxFiling = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await TaxFilingService.deleteTaxFiling(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, null, 'Tax filing deleted successfully');
  } catch (error) {
    if (error.message === 'TAX_FILING_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Tax filing not found');
    }
    if (error.message === 'TAX_FILING_ALREADY_SUBMITTED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot delete submitted tax filing');
    }
    throw error;
  }
});

/**
 * @desc    Calculate tax liability
 * @route   POST /api/tax-filings/:id/calculate
 * @access  Private
 */
const calculateTaxLiability = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const calculation = await TaxFilingService.calculateTaxLiability(req.params.id, req.user.id);
    return ApiResponse.success(res, calculation, 'Tax liability calculated successfully');
  } catch (error) {
    if (error.message === 'TAX_FILING_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Tax filing not found');
    }
    throw error;
  }
});

/**
 * @desc    Submit tax filing
 * @route   POST /api/tax-filings/:id/submit
 * @access  Private
 */
const submitTaxFiling = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const taxFiling = await TaxFilingService.submitTaxFiling(req.params.id, req.user.id);
    return ApiResponse.success(res, taxFiling, 'Tax filing submitted successfully');
  } catch (error) {
    if (error.message === 'TAX_FILING_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Tax filing not found');
    }
    if (error.message === 'TAX_FILING_INCOMPLETE') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Tax filing is incomplete and cannot be submitted');
    }
    if (error.message === 'TAX_FILING_ALREADY_SUBMITTED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Tax filing already submitted');
    }
    throw error;
  }
});

/**
 * @desc    Get tax filing statistics
 * @route   GET /api/tax-filings/statistics
 * @access  Private
 */
const getTaxFilingStatistics = ApiResponse.asyncHandler(async (req, res, next) => {
  const filters = {
    taxYear: req.query.taxYear,
    filingType: req.query.filingType,
    clientId: req.query.clientId,
    financialPeriodEnd: req.query.financialPeriodEnd
  };

  try {
    const statistics = await TaxFilingService.getTaxFilingStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, statistics, 'Tax filing statistics retrieved successfully');
  } catch (error) {
    throw error;
  }
});

/**
 * @desc    Get tax filings by client
 * @route   GET /api/tax-filings/client/:clientId
 * @access  Private
 */
const getTaxFilingsByClient = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const pagination = { page, limit };

  try {
    const result = await TaxFilingService.getTaxFilingsByClient(req.params.clientId, pagination, req.user.role, req.user.id);
    return ApiResponse.paginated(res, result.taxFilings, result.pagination, 'Client tax filings retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    throw error;
  }
});

/**
 * @desc    Get tax filing progress
 * @route   GET /api/tax-filings/:id/progress
 * @access  Private
 */
const getTaxFilingProgress = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const progress = await TaxFilingService.getTaxFilingProgress(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, progress, 'Tax filing progress retrieved successfully');
  } catch (error) {
    if (error.message === 'TAX_FILING_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Tax filing not found');
    }
    throw error;
  }
});

/**
 * @desc    Get available financial period ends
 * @route   GET /api/tax-filings/financial-period-ends
 * @access  Private
 */
const getFinancialPeriodEnds = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const periodEnds = await TaxFilingService.getAvailableFinancialPeriodEnds(req.user.role, req.user.id);
    return ApiResponse.success(res, periodEnds, 'Financial period ends retrieved successfully');
  } catch (error) {
    throw error;
  }
});

module.exports = {
  createTaxFiling,
  getTaxFilings,
  getTaxFiling,
  updateTaxFiling,
  deleteTaxFiling,
  calculateTaxLiability,
  submitTaxFiling,
  getTaxFilingStatistics,
  getTaxFilingsByClient,
  getTaxFilingProgress,
  getFinancialPeriodEnds
};