const { body, param, query, validationResult } = require('express-validator');
const TaxRulesService = require('../services/taxRulesService');
const TaxRuleDocumentService = require('../services/taxRuleDocumentService');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

const taxRulesService = new TaxRulesService();
const taxRuleDocumentService = new TaxRuleDocumentService();

// Get all tax rules (from TaxRuleDocument collection, grouped by section and subsection)
const getTaxRules = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { page = 1, limit = 1000, section, documentName, sectionNumber, subsectionNumber, category, effectiveYear } = req.query;
    const filters = {};
    
    if (section) filters.section = section;
    if (documentName) filters.documentName = documentName;
    if (sectionNumber || subsectionNumber || category || effectiveYear) {
      filters.metadata = {};
      if (sectionNumber) filters.metadata.sectionNumber = sectionNumber;
      if (subsectionNumber) filters.metadata.subsectionNumber = subsectionNumber;
      if (category) filters.metadata.category = category;
      if (effectiveYear) filters.metadata.effectiveYear = parseInt(effectiveYear);
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    // Use TaxRuleDocument service to get grouped tax rules
    const taxRules = await taxRuleDocumentService.getTaxRulesGrouped(filters, options);
    return ApiResponse.success(res, taxRules, 'Tax rules retrieved successfully');
  } catch (error) {
    console.error('Error getting tax rules:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Get tax rule by ID
const getTaxRule = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const taxRule = await taxRulesService.getTaxRuleById(req.params.id);
    if (!taxRule) {
      return ApiResponse.notFound(res, 'Tax rule');
    }

    return ApiResponse.success(res, taxRule, 'Tax rule retrieved successfully');
  } catch (error) {
    console.error('Error getting tax rule:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Create new tax rules
const createTaxRules = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const taxRuleData = {
      ...req.body,
      createdBy: req.user.id
    };

    const taxRule = await taxRulesService.createTaxRule(taxRuleData);
    return ApiResponse.created(res, taxRule, 'Tax rules created successfully');
  } catch (error) {
    console.error('Error creating tax rules:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Update tax rules
const updateTaxRules = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const taxRule = await taxRulesService.updateTaxRule(req.params.id, updateData);
    if (!taxRule) {
      return ApiResponse.notFound(res, 'Tax rule');
    }

    return ApiResponse.success(res, taxRule, 'Tax rules updated successfully');
  } catch (error) {
    console.error('Error updating tax rules:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Delete tax rules
const deleteTaxRules = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const taxRule = await taxRulesService.deleteTaxRule(req.params.id);
    if (!taxRule) {
      return ApiResponse.notFound(res, 'Tax rule');
    }

    return ApiResponse.success(res, null, 'Tax rules deleted successfully');
  } catch (error) {
    console.error('Error deleting tax rules:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Get tax rules by type
const getTaxRulesByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { page = 1, limit = 10, status, effectiveYear } = req.query;
    const filters = { ruleType: req.params.ruleType };
    
    if (status) filters.status = status;
    if (effectiveYear) filters.effectiveYear = parseInt(effectiveYear);

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { effectiveYear: -1, priority: 1 }
    };

    const taxRules = await taxRulesService.getTaxRulesByType(req.params.ruleType, filters, options);
    return ApiResponse.success(res, taxRules, 'Tax rules retrieved successfully');
  } catch (error) {
    console.error('Error getting tax rules by type:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Get tax rules by year
const getTaxRulesByYear = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { page = 1, limit = 10, status, category } = req.query;
    const filters = { effectiveYear: parseInt(req.params.taxYear) };
    
    if (status) filters.status = status;
    if (category) filters.category = category;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { priority: 1, createdAt: -1 }
    };

    const taxRules = await taxRulesService.getTaxRulesByYear(parseInt(req.params.taxYear), filters, options);
    return ApiResponse.success(res, taxRules, 'Tax rules retrieved successfully');
  } catch (error) {
    console.error('Error getting tax rules by year:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Apply tax rules
const applyTaxRules = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const result = await taxRulesService.applyTaxRules(
      req.body.income,
      req.body.category,
      req.body.effectiveDate,
      req.body.deductions,
      req.body.exemptions,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, result, 'Tax rules applied successfully');
  } catch (error) {
    console.error('Error applying tax rules:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Validate tax rules
const validateTaxRules = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const validationResult = await taxRulesService.validateTaxRules(
      req.body.ruleName,
      req.body.ruleCode,
      req.body.category,
      req.body.ruleConfiguration,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, validationResult, 'Tax rules validation completed');
  } catch (error) {
    console.error('Error validating tax rules:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Get tax rules statistics
const getTaxRulesStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array());
    }

    const { groupBy, effectiveYear } = req.query;
    const filters = {};
    
    if (effectiveYear) filters.effectiveYear = parseInt(effectiveYear);

    const statistics = await taxRulesService.getTaxRulesStatistics(
      filters,
      groupBy || 'category',
      req.user.role,
      req.user.id
    );

    // Ensure statistics is a valid object
    if (!statistics || typeof statistics !== 'object') {
      logger.error('Invalid statistics response:', statistics);
      return ApiResponse.internalError(res, 'Invalid statistics data returned', null);
    }

    return ApiResponse.success(res, statistics, 'Statistics retrieved successfully');
  } catch (error) {
    console.error('Error getting tax rules statistics:', error);
    return ApiResponse.internalError(res, error.message || 'Internal server error', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

// Validation middleware
const validateTaxRuleId = [
  param('id').isMongoId().withMessage('Invalid tax rule ID')
];

const validateCategory = [
  param('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required')
];

const validateCreateTaxRules = [
  body('ruleName').notEmpty().withMessage('Rule name is required'),
  body('ruleCode').notEmpty().withMessage('Rule code is required'),
  body('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('effectiveYear').isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required'),
  body('status').isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required')
];

const validateUpdateTaxRules = [
  param('id').isMongoId().withMessage('Invalid tax rule ID'),
  body('ruleName').optional().notEmpty().withMessage('Rule name cannot be empty'),
  body('ruleCode').optional().notEmpty().withMessage('Rule code cannot be empty'),
  body('category').optional().isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty'),
  body('effectiveYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required'),
  body('status').optional().isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required')
];

const validateApplyTaxRules = [
  body('income').isFloat({ min: 0 }).withMessage('Income must be a non-negative number'),
  body('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('effectiveDate').optional().isISO8601().withMessage('Valid effective date is required')
];

const validateTaxRulesValidation = [
  body('ruleName').notEmpty().withMessage('Rule name is required'),
  body('ruleCode').notEmpty().withMessage('Rule code is required'),
  body('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('ruleConfiguration').isObject().withMessage('Rule configuration must be an object')
];

module.exports = {
  createTaxRules,
  getTaxRules,
  getTaxRule,
  updateTaxRules,
  deleteTaxRules,
  getTaxRulesByType,
  getTaxRulesByYear,
  applyTaxRules,
  validateTaxRules,
  getTaxRulesStatistics,
  validateTaxRuleId,
  validateCategory,
  validateCreateTaxRules,
  validateUpdateTaxRules,
  validateApplyTaxRules,
  validateTaxRulesValidation
};