const { body, param, query, validationResult } = require('express-validator');
const TaxFormService = require('../services/taxFormService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all tax forms
const getTaxForms = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const filters = {
      formCode: req.query.formCode,
      formType: req.query.formType,
      taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
      isActive: req.query.isActive
    };

    const pagination = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10
    };

    const result = await TaxFormService.getTaxForms(
      filters, 
      pagination, 
      req.user.role, 
      req.user.id
    );

    return ApiResponse.success(res, 'Tax forms retrieved successfully', result);
  } catch (error) {
    console.error('Error getting tax forms:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get tax form by ID
const getTaxForm = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const taxForm = await TaxFormService.getTaxFormById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Tax form retrieved successfully', taxForm);
  } catch (error) {
    console.error('Error getting tax form:', error);
    if (error.message === 'TAX_FORM_NOT_FOUND') {
      return ApiResponse.error(res, 'Tax form not found', 404);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new tax form
const createTaxForm = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const taxFormData = {
      ...req.body,
      createdBy: req.user.id
    };

    const taxForm = await TaxFormService.createTaxForm(taxFormData, req.user.role);
    return ApiResponse.success(res, 'Tax form created successfully', taxForm, 201);
  } catch (error) {
    console.error('Error creating tax form:', error);
    if (error.message === 'DUPLICATE_FORM_CODE') {
      return ApiResponse.error(res, 'Form code already exists', 409);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update tax form
const updateTaxForm = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const taxForm = await TaxFormService.updateTaxForm(
      req.params.id,
      updateData,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Tax form updated successfully', taxForm);
  } catch (error) {
    console.error('Error updating tax form:', error);
    if (error.message === 'TAX_FORM_NOT_FOUND') {
      return ApiResponse.error(res, 'Tax form not found', 404);
    }
    if (error.message === 'DUPLICATE_FORM_CODE') {
      return ApiResponse.error(res, 'Form code already exists', 409);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete tax form
const deleteTaxForm = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    await TaxFormService.deleteTaxForm(
      req.params.id,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Tax form deleted successfully');
  } catch (error) {
    console.error('Error deleting tax form:', error);
    if (error.message === 'TAX_FORM_NOT_FOUND') {
      return ApiResponse.error(res, 'Tax form not found', 404);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get tax forms by type
const getTaxFormsByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const pagination = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10
    };

    const result = await TaxFormService.getTaxFormsByType(
      req.params.formType,
      pagination,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Tax forms retrieved successfully', result);
  } catch (error) {
    console.error('Error getting tax forms by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get tax forms by year
const getTaxFormsByYear = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const pagination = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10
    };

    const result = await TaxFormService.getTaxFormsByYear(
      parseInt(req.params.taxYear),
      pagination,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Tax forms retrieved successfully', result);
  } catch (error) {
    console.error('Error getting tax forms by year:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate tax form
const validateTaxForm = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await TaxFormService.validateTaxFormData(
      req.body.formId,
      req.body.formData,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form validation completed', validationResult);
  } catch (error) {
    console.error('Error validating tax form:', error);
    if (error.message === 'TAX_FORM_NOT_FOUND') {
      return ApiResponse.error(res, 'Tax form not found', 404);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get tax form statistics
const getTaxFormStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const filters = {
      formType: req.query.formType,
      taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
      isActive: req.query.isActive
    };

    const statistics = await TaxFormService.getTaxFormStatistics(
      filters,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting tax form statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateTaxFormCreation = [
  body('formCode').notEmpty().withMessage('Form code is required'),
  body('formName').notEmpty().withMessage('Form name is required'),
  body('formType').isIn(['individual', 'company', 'partnership', 'trust', 'other']).withMessage('Invalid form type'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
  body('isActive').isBoolean().withMessage('Is active must be a boolean')
];

const validateTaxFormUpdate = [
  param('id').isMongoId().withMessage('Invalid tax form ID'),
  body('formCode').optional().notEmpty().withMessage('Form code cannot be empty'),
  body('formName').optional().notEmpty().withMessage('Form name cannot be empty'),
  body('formType').optional().isIn(['individual', 'company', 'partnership', 'trust', 'other']).withMessage('Invalid form type'),
  body('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
  body('isActive').optional().isBoolean().withMessage('Is active must be a boolean')
];

const validateTaxFormId = [
  param('id').isMongoId().withMessage('Invalid tax form ID')
];

const validateFormType = [
  param('formType').isIn(['individual', 'company', 'partnership', 'trust', 'other']).withMessage('Invalid form type')
];

const validateTaxYear = [
  param('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateTaxFormValidation = [
  body('formId').isMongoId().withMessage('Invalid form ID'),
  body('formData').isObject().withMessage('Form data must be an object')
];

module.exports = {
  createTaxForm,
  getTaxForms,
  getTaxForm,
  updateTaxForm,
  deleteTaxForm,
  getTaxFormsByType,
  getTaxFormsByYear,
  validateTaxForm,
  getTaxFormStatistics,
  validateTaxFormCreation,
  validateTaxFormUpdate,
  validateTaxFormId,
  validateFormType,
  validateTaxYear,
  validateTaxFormValidation
};