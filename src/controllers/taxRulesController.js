const { body, param, query, validationResult } = require('express-validator');
const TaxRulesService = require('../services/taxRulesService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Tax Rules Controller
 * Handles tax rules and regulations operations
 */
class TaxRulesController {
  constructor() {
    this.taxRulesService = new TaxRulesService();
  }

  /**
   * Get all tax rules
   * @route GET /api/tax-rules
   * @access Private
   */
  async getAllTaxRules(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, category, status, effectiveYear, search } = req.query;
      const filters = {};
      
      if (category) filters.category = category;
      if (status) filters.status = status;
      if (effectiveYear) filters.effectiveYear = parseInt(effectiveYear);
      if (search) {
        filters.$or = [
          { ruleName: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { ruleCode: { $regex: search, $options: 'i' } }
        ];
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { effectiveYear: -1, createdAt: -1 }
      };

      const taxRules = await this.taxRulesService.getAllTaxRules(filters, options);
      return apiResponse.successResponseWithData(res, 'Tax rules retrieved successfully.', taxRules);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get tax rule by ID
   * @route GET /api/tax-rules/:id
   * @access Private
   */
  async getTaxRuleById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const taxRule = await this.taxRulesService.getTaxRuleById(req.params.id);
      if (!taxRule) {
        return apiResponse.notFoundResponse(res, 'Tax rule not found.');
      }

      return apiResponse.successResponseWithData(res, 'Tax rule retrieved successfully.', taxRule);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new tax rule
   * @route POST /api/tax-rules
   * @access Private (Admin only)
   */
  async createTaxRule(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const taxRuleData = {
        ...req.body,
        createdBy: req.user.id
      };

      const taxRule = await this.taxRulesService.createTaxRule(taxRuleData);
      return apiResponse.successResponseWithData(res, 'Tax rule created successfully.', taxRule);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update tax rule
   * @route PUT /api/tax-rules/:id
   * @access Private (Admin only)
   */
  async updateTaxRule(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const taxRule = await this.taxRulesService.updateTaxRule(req.params.id, updateData);
      if (!taxRule) {
        return apiResponse.notFoundResponse(res, 'Tax rule not found.');
      }

      return apiResponse.successResponseWithData(res, 'Tax rule updated successfully.', taxRule);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete tax rule
   * @route DELETE /api/tax-rules/:id
   * @access Private (Admin only)
   */
  async deleteTaxRule(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const taxRule = await this.taxRulesService.deleteTaxRule(req.params.id);
      if (!taxRule) {
        return apiResponse.notFoundResponse(res, 'Tax rule not found.');
      }

      return apiResponse.successResponse(res, 'Tax rule deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get tax rules by category
   * @route GET /api/tax-rules/category/:category
   * @access Private
   */
  async getTaxRulesByCategory(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, status, effectiveYear } = req.query;
      const filters = { category: req.params.category };
      
      if (status) filters.status = status;
      if (effectiveYear) filters.effectiveYear = parseInt(effectiveYear);

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { effectiveYear: -1, priority: 1 }
      };

      const taxRules = await this.taxRulesService.getTaxRulesByCategory(req.params.category, filters, options);
      return apiResponse.successResponseWithData(res, 'Tax rules retrieved successfully.', taxRules);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get effective tax rules
   * @route GET /api/tax-rules/effective
   * @access Private
   */
  async getEffectiveTaxRules(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { category, effectiveDate, page = 1, limit = 10 } = req.query;
      const filters = {};
      
      if (category) filters.category = category;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { priority: 1, effectiveYear: -1 }
      };

      const effectiveRules = await this.taxRulesService.getEffectiveTaxRules(
        effectiveDate ? new Date(effectiveDate) : new Date(),
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'Effective tax rules retrieved successfully.', effectiveRules);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Calculate tax based on rules
   * @route POST /api/tax-rules/calculate
   * @access Private
   */
  async calculateTax(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { income, category, effectiveDate, deductions = [], exemptions = [] } = req.body;
      
      const calculation = await this.taxRulesService.calculateTax(
        income,
        category,
        effectiveDate ? new Date(effectiveDate) : new Date(),
        deductions,
        exemptions
      );
      
      return apiResponse.successResponseWithData(res, 'Tax calculated successfully.', calculation);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Validate tax rule configuration
   * @route POST /api/tax-rules/validate
   * @access Private (Admin only)
   */
  async validateTaxRule(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const validation = await this.taxRulesService.validateTaxRule(req.body);
      return apiResponse.successResponseWithData(res, 'Tax rule validation completed.', validation);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get tax rule versions
   * @route GET /api/tax-rules/:id/versions
   * @access Private
   */
  async getTaxRuleVersions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10 } = req.query;
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { version: -1 }
      };

      const versions = await this.taxRulesService.getTaxRuleVersions(req.params.id, options);
      return apiResponse.successResponseWithData(res, 'Tax rule versions retrieved successfully.', versions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create tax rule version
   * @route POST /api/tax-rules/:id/versions
   * @access Private (Admin only)
   */
  async createTaxRuleVersion(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const versionData = {
        ...req.body,
        createdBy: req.user.id
      };

      const version = await this.taxRulesService.createTaxRuleVersion(req.params.id, versionData);
      if (!version) {
        return apiResponse.notFoundResponse(res, 'Tax rule not found.');
      }

      return apiResponse.successResponseWithData(res, 'Tax rule version created successfully.', version);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Activate tax rule version
   * @route PUT /api/tax-rules/:id/versions/:versionId/activate
   * @access Private (Admin only)
   */
  async activateTaxRuleVersion(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const result = await this.taxRulesService.activateTaxRuleVersion(
        req.params.id,
        req.params.versionId,
        req.user.id
      );
      
      if (!result) {
        return apiResponse.notFoundResponse(res, 'Tax rule or version not found.');
      }

      return apiResponse.successResponseWithData(res, 'Tax rule version activated successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get tax rule categories
   * @route GET /api/tax-rules/categories
   * @access Private
   */
  async getTaxRuleCategories(req, res) {
    try {
      const categories = await this.taxRulesService.getTaxRuleCategories();
      return apiResponse.successResponseWithData(res, 'Tax rule categories retrieved successfully.', categories);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Import tax rules from file
   * @route POST /api/tax-rules/import
   * @access Private (Admin only)
   */
  async importTaxRules(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      if (!req.file) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', [{ msg: 'File is required' }]);
      }

      const { validateOnly = false } = req.body;
      const result = await this.taxRulesService.importTaxRules(
        req.file.buffer,
        req.file.mimetype,
        validateOnly === 'true',
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'Tax rules import completed.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Export tax rules
   * @route GET /api/tax-rules/export
   * @access Private (Admin only)
   */
  async exportTaxRules(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'csv', category, status, effectiveYear } = req.query;
      const filters = {};
      
      if (category) filters.category = category;
      if (status) filters.status = status;
      if (effectiveYear) filters.effectiveYear = parseInt(effectiveYear);

      const exportData = await this.taxRulesService.exportTaxRules(filters, format);
      if (!exportData) {
        return apiResponse.notFoundResponse(res, 'No tax rules found for export.');
      }

      res.setHeader('Content-Type', exportData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      return res.send(exportData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get tax rule statistics
   * @route GET /api/tax-rules/stats
   * @access Private (Admin only)
   */
  async getTaxRuleStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { groupBy = 'category', effectiveYear } = req.query;
      const filters = {};
      
      if (effectiveYear) filters.effectiveYear = parseInt(effectiveYear);

      const stats = await this.taxRulesService.getTaxRuleStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Tax rule statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Search tax rules
   * @route GET /api/tax-rules/search
   * @access Private
   */
  async searchTaxRules(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { query: searchQuery, category, status, page = 1, limit = 10 } = req.query;
      
      if (!searchQuery) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', [{ msg: 'Search query is required' }]);
      }

      const filters = {};
      if (category) filters.category = category;
      if (status) filters.status = status;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { relevanceScore: -1, effectiveYear: -1 }
      };

      const searchResults = await this.taxRulesService.searchTaxRules(searchQuery, filters, options);
      return apiResponse.successResponseWithData(res, 'Tax rules search completed.', searchResults);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get tax rule dependencies
   * @route GET /api/tax-rules/:id/dependencies
   * @access Private
   */
  async getTaxRuleDependencies(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const dependencies = await this.taxRulesService.getTaxRuleDependencies(req.params.id);
      if (!dependencies) {
        return apiResponse.notFoundResponse(res, 'Tax rule not found.');
      }

      return apiResponse.successResponseWithData(res, 'Tax rule dependencies retrieved successfully.', dependencies);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Clone tax rule
   * @route POST /api/tax-rules/:id/clone
   * @access Private (Admin only)
   */
  async cloneTaxRule(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { newRuleName, newRuleCode, effectiveYear } = req.body;
      const clonedRule = await this.taxRulesService.cloneTaxRule(
        req.params.id,
        {
          newRuleName,
          newRuleCode,
          effectiveYear: effectiveYear ? parseInt(effectiveYear) : undefined
        },
        req.user.id
      );
      
      if (!clonedRule) {
        return apiResponse.notFoundResponse(res, 'Tax rule not found.');
      }

      return apiResponse.successResponseWithData(res, 'Tax rule cloned successfully.', clonedRule);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Bulk update tax rules
   * @route PUT /api/tax-rules/bulk-update
   * @access Private (Admin only)
   */
  async bulkUpdateTaxRules(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { ruleIds, updateData } = req.body;
      const result = await this.taxRulesService.bulkUpdateTaxRules(
        ruleIds,
        {
          ...updateData,
          updatedBy: req.user.id
        }
      );
      
      return apiResponse.successResponseWithData(res, 'Tax rules updated successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateTaxRuleId = [
  param('id').isMongoId().withMessage('Invalid tax rule ID')
];

const validateVersionId = [
  param('versionId').isMongoId().withMessage('Invalid version ID')
];

const validateCategory = [
  param('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required')
];

const validateCreateTaxRule = [
  body('ruleName').notEmpty().withMessage('Rule name is required'),
  body('ruleCode').notEmpty().withMessage('Rule code is required'),
  body('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('effectiveYear').isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required'),
  body('status').isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required'),
  body('priority').optional().isInt({ min: 1 }).withMessage('Priority must be a positive integer'),
  body('ruleConfiguration').isObject().withMessage('Rule configuration must be an object'),
  body('applicableEntities').optional().isArray().withMessage('Applicable entities must be an array'),
  body('conditions').optional().isArray().withMessage('Conditions must be an array')
];

const validateUpdateTaxRule = [
  body('ruleName').optional().notEmpty().withMessage('Rule name cannot be empty'),
  body('ruleCode').optional().notEmpty().withMessage('Rule code cannot be empty'),
  body('category').optional().isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty'),
  body('effectiveYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required'),
  body('status').optional().isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required'),
  body('priority').optional().isInt({ min: 1 }).withMessage('Priority must be a positive integer'),
  body('ruleConfiguration').optional().isObject().withMessage('Rule configuration must be an object'),
  body('applicableEntities').optional().isArray().withMessage('Applicable entities must be an array'),
  body('conditions').optional().isArray().withMessage('Conditions must be an array')
];

const validateCalculateTax = [
  body('income').isFloat({ min: 0 }).withMessage('Income must be a non-negative number'),
  body('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('effectiveDate').optional().isISO8601().withMessage('Valid effective date is required'),
  body('deductions').optional().isArray().withMessage('Deductions must be an array'),
  body('exemptions').optional().isArray().withMessage('Exemptions must be an array')
];

const validateTaxRuleValidation = [
  body('ruleName').notEmpty().withMessage('Rule name is required'),
  body('ruleCode').notEmpty().withMessage('Rule code is required'),
  body('category').isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  body('ruleConfiguration').isObject().withMessage('Rule configuration must be an object')
];

const validateCreateVersion = [
  body('versionNotes').notEmpty().withMessage('Version notes are required'),
  body('ruleConfiguration').isObject().withMessage('Rule configuration must be an object'),
  body('effectiveDate').optional().isISO8601().withMessage('Valid effective date is required')
];

const validateCloneTaxRule = [
  body('newRuleName').notEmpty().withMessage('New rule name is required'),
  body('newRuleCode').notEmpty().withMessage('New rule code is required'),
  body('effectiveYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required')
];

const validateBulkUpdate = [
  body('ruleIds').isArray({ min: 1 }).withMessage('Rule IDs array is required'),
  body('ruleIds.*').isMongoId().withMessage('Invalid rule ID'),
  body('updateData').isObject().withMessage('Update data must be an object')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('category').optional().isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  query('status').optional().isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required'),
  query('effectiveYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required')
];

const validateSearchQuery = [
  query('query').notEmpty().withMessage('Search query is required'),
  query('category').optional().isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  query('status').optional().isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

const validateExportQuery = [
  query('format').optional().isIn(['csv', 'excel', 'json']).withMessage('Valid export format is required'),
  query('category').optional().isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  query('status').optional().isIn(['draft', 'active', 'inactive', 'archived']).withMessage('Valid status is required'),
  query('effectiveYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required')
];

const validateStatsQuery = [
  query('groupBy').optional().isIn(['category', 'status', 'effectiveYear', 'priority']).withMessage('Valid groupBy parameter is required'),
  query('effectiveYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Valid effective year is required')
];

const validateEffectiveRulesQuery = [
  query('category').optional().isIn(['income_tax', 'corporate_tax', 'gst', 'sst', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_duty']).withMessage('Valid category is required'),
  query('effectiveDate').optional().isISO8601().withMessage('Valid effective date is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

module.exports = {
  TaxRulesController,
  validateTaxRuleId,
  validateVersionId,
  validateCategory,
  validateCreateTaxRule,
  validateUpdateTaxRule,
  validateCalculateTax,
  validateTaxRuleValidation,
  validateCreateVersion,
  validateCloneTaxRule,
  validateBulkUpdate,
  validatePaginationQuery,
  validateSearchQuery,
  validateExportQuery,
  validateStatsQuery,
  validateEffectiveRulesQuery
};