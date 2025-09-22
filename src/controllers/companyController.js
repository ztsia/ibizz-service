const { body, param, query, validationResult } = require('express-validator');
const CompanyService = require('../services/companyService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all company records
const getCompanies = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, companyType, isActive, registrationNumber } = req.query;
    const filters = {};
    
    if (companyType) filters.companyType = companyType;
    if (isActive !== undefined) filters.isActive = isActive === 'true';
    if (registrationNumber) filters.registrationNumber = new RegExp(registrationNumber, 'i');

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await CompanyService.getAllCompanies(filters, options);
    return ApiResponse.success(res, 'Company records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting company records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get company record by ID
const getCompany = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const company = await CompanyService.getCompanyById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!company) {
      return ApiResponse.error(res, 'Company record not found', 404);
    }

    return ApiResponse.success(res, 'Company record retrieved successfully', company);
  } catch (error) {
    console.error('Error getting company record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new company record
const createCompany = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const companyData = {
      ...req.body,
      createdBy: req.user.id
    };

    const company = await CompanyService.createCompany(companyData);
    return ApiResponse.success(res, 'Company record created successfully', company, 201);
  } catch (error) {
    console.error('Error creating company record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update company record
const updateCompany = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const company = await CompanyService.updateCompany(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!company) {
      return ApiResponse.error(res, 'Company record not found', 404);
    }

    return ApiResponse.success(res, 'Company record updated successfully', company);
  } catch (error) {
    console.error('Error updating company record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete company record
const deleteCompany = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await CompanyService.deleteCompany(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Company record not found', 404);
    }

    return ApiResponse.success(res, 'Company record deleted successfully');
  } catch (error) {
    console.error('Error deleting company record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get company directors
const getCompanyDirectors = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const directors = await CompanyService.getCompanyDirectors(
      req.params.id,
      req.user.id
    );

    if (!directors) {
      return ApiResponse.error(res, 'Company record not found', 404);
    }

    return ApiResponse.success(res, 'Company directors retrieved successfully', directors);
  } catch (error) {
    console.error('Error getting company directors:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get company shareholders
const getCompanyShareholders = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const shareholders = await CompanyService.getCompanyShareholders(
      req.params.id,
      req.user.id
    );

    if (!shareholders) {
      return ApiResponse.error(res, 'Company record not found', 404);
    }

    return ApiResponse.success(res, 'Company shareholders retrieved successfully', shareholders);
  } catch (error) {
    console.error('Error getting company shareholders:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get companies by type
const getCompaniesByType = async (req, res) => {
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

    const result = await CompanyService.getCompaniesByType(
      req.user.id,
      req.params.companyType,
      options
    );

    return ApiResponse.success(res, 'Company records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting companies by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get companies by status
const getCompaniesByStatus = async (req, res) => {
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

    const result = await CompanyService.getCompaniesByStatus(
      req.user.id,
      req.params.status,
      options
    );

    return ApiResponse.success(res, 'Company records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting companies by status:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get company statistics
const getCompanyStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { companyType } = req.query;
    const filters = {};
    
    if (companyType) filters.companyType = companyType;

    const statistics = await CompanyService.getCompanyStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting company statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate company registration
const validateCompanyRegistration = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await CompanyService.validateCompanyRegistration(
      req.body.registrationNumber,
      req.body.companyName,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Company registration validation completed', validationResult);
  } catch (error) {
    console.error('Error validating company registration:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateCompanyCreation = [
  body('companyName').notEmpty().withMessage('Company name is required'),
  body('registrationNumber').notEmpty().withMessage('Registration number is required'),
  body('companyType').notEmpty().withMessage('Company type is required'),
  body('incorporationDate').isISO8601().withMessage('Incorporation date must be a valid date'),
  body('address.street').notEmpty().withMessage('Street address is required'),
  body('address.city').notEmpty().withMessage('City is required'),
  body('address.state').notEmpty().withMessage('State is required'),
  body('address.postalCode').notEmpty().withMessage('Postal code is required')
];

const validateCompanyUpdate = [
  param('id').isMongoId().withMessage('Invalid company ID'),
  body('companyName').optional().notEmpty().withMessage('Company name cannot be empty'),
  body('registrationNumber').optional().notEmpty().withMessage('Registration number cannot be empty'),
  body('companyType').optional().notEmpty().withMessage('Company type cannot be empty'),
  body('incorporationDate').optional().isISO8601().withMessage('Incorporation date must be a valid date')
];

const validateCompanyId = [
  param('id').isMongoId().withMessage('Invalid company ID')
];

const validateCompanyType = [
  param('companyType').notEmpty().withMessage('Company type is required')
];

const validateRegistrationNumber = [
  body('registrationNumber').notEmpty().withMessage('Registration number is required'),
  body('companyName').optional().notEmpty().withMessage('Company name cannot be empty')
];

module.exports = {
  createCompany,
  getCompanies,
  getCompany,
  updateCompany,
  deleteCompany,
  getCompanyDirectors,
  getCompanyShareholders,
  getCompaniesByType,
  getCompaniesByStatus,
  getCompanyStatistics,
  validateCompanyRegistration,
  validateCompanyCreation,
  validateCompanyUpdate,
  validateCompanyId,
  validateCompanyType,
  validateRegistrationNumber
};