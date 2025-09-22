const { body, param, query, validationResult } = require('express-validator');
const FormFieldService = require('../services/formFieldService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Form Field Controller
 * Handles form field and configuration operations
 */
class FormFieldController {
  constructor() {
    this.formFieldService = new FormFieldService();
  }

  /**
   * Get all form fields
   * @route GET /api/form-fields
   * @access Private
   */
  async getAllFormFields(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, formType, fieldType, status, search } = req.query;
      const filters = {};
      
      if (formType) filters.formType = formType;
      if (fieldType) filters.fieldType = fieldType;
      if (status) filters.status = status;
      if (search) {
        filters.$or = [
          { fieldName: { $regex: search, $options: 'i' } },
          { label: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } }
        ];
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { formType: 1, displayOrder: 1, createdAt: -1 }
      };

      const formFields = await this.formFieldService.getAllFormFields(filters, options);
      return apiResponse.successResponseWithData(res, 'Form fields retrieved successfully.', formFields);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get form field by ID
   * @route GET /api/form-fields/:id
   * @access Private
   */
  async getFormFieldById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const formField = await this.formFieldService.getFormFieldById(req.params.id);
      if (!formField) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form field retrieved successfully.', formField);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new form field
   * @route POST /api/form-fields
   * @access Private (Admin only)
   */
  async createFormField(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const formFieldData = {
        ...req.body,
        createdBy: req.user.id
      };

      const formField = await this.formFieldService.createFormField(formFieldData);
      return apiResponse.successResponseWithData(res, 'Form field created successfully.', formField);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update form field
   * @route PUT /api/form-fields/:id
   * @access Private (Admin only)
   */
  async updateFormField(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const formField = await this.formFieldService.updateFormField(req.params.id, updateData);
      if (!formField) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form field updated successfully.', formField);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete form field
   * @route DELETE /api/form-fields/:id
   * @access Private (Admin only)
   */
  async deleteFormField(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const formField = await this.formFieldService.deleteFormField(req.params.id);
      if (!formField) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponse(res, 'Form field deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get form fields by form type
   * @route GET /api/form-fields/form-type/:formType
   * @access Private
   */
  async getFormFieldsByType(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 50, status = 'active', includeInactive = false } = req.query;
      const filters = { formType: req.params.formType };
      
      if (!includeInactive) {
        filters.status = status;
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { displayOrder: 1, fieldName: 1 }
      };

      const formFields = await this.formFieldService.getFormFieldsByType(req.params.formType, filters, options);
      return apiResponse.successResponseWithData(res, 'Form fields retrieved successfully.', formFields);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get form configuration
   * @route GET /api/form-fields/config/:formType
   * @access Private
   */
  async getFormConfiguration(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { version, includeConditional = true } = req.query;
      const config = await this.formFieldService.getFormConfiguration(
        req.params.formType,
        version,
        includeConditional === 'true'
      );
      
      if (!config) {
        return apiResponse.notFoundResponse(res, 'Form configuration not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form configuration retrieved successfully.', config);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Validate form data
   * @route POST /api/form-fields/validate/:formType
   * @access Private
   */
  async validateFormData(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { formData, version } = req.body;
      const validation = await this.formFieldService.validateFormData(
        req.params.formType,
        formData,
        version
      );
      
      return apiResponse.successResponseWithData(res, 'Form validation completed.', validation);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Reorder form fields
   * @route PUT /api/form-fields/reorder/:formType
   * @access Private (Admin only)
   */
  async reorderFormFields(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { fieldOrders } = req.body;
      const result = await this.formFieldService.reorderFormFields(
        req.params.formType,
        fieldOrders,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'Form fields reordered successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Clone form field
   * @route POST /api/form-fields/:id/clone
   * @access Private (Admin only)
   */
  async cloneFormField(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { newFieldName, newLabel, targetFormType } = req.body;
      const clonedField = await this.formFieldService.cloneFormField(
        req.params.id,
        {
          newFieldName,
          newLabel,
          targetFormType
        },
        req.user.id
      );
      
      if (!clonedField) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form field cloned successfully.', clonedField);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get form field options
   * @route GET /api/form-fields/:id/options
   * @access Private
   */
  async getFormFieldOptions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { search, limit = 50 } = req.query;
      const options = await this.formFieldService.getFormFieldOptions(
        req.params.id,
        search,
        parseInt(limit)
      );
      
      if (!options) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form field options retrieved successfully.', options);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update form field options
   * @route PUT /api/form-fields/:id/options
   * @access Private (Admin only)
   */
  async updateFormFieldOptions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { options } = req.body;
      const result = await this.formFieldService.updateFormFieldOptions(
        req.params.id,
        options,
        req.user.id
      );
      
      if (!result) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form field options updated successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get conditional logic
   * @route GET /api/form-fields/:id/conditional-logic
   * @access Private
   */
  async getConditionalLogic(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const logic = await this.formFieldService.getConditionalLogic(req.params.id);
      if (!logic) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Conditional logic retrieved successfully.', logic);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update conditional logic
   * @route PUT /api/form-fields/:id/conditional-logic
   * @access Private (Admin only)
   */
  async updateConditionalLogic(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { conditionalLogic } = req.body;
      const result = await this.formFieldService.updateConditionalLogic(
        req.params.id,
        conditionalLogic,
        req.user.id
      );
      
      if (!result) {
        return apiResponse.notFoundResponse(res, 'Form field not found.');
      }

      return apiResponse.successResponseWithData(res, 'Conditional logic updated successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get form types
   * @route GET /api/form-fields/form-types
   * @access Private
   */
  async getFormTypes(req, res) {
    try {
      const formTypes = await this.formFieldService.getFormTypes();
      return apiResponse.successResponseWithData(res, 'Form types retrieved successfully.', formTypes);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get field types
   * @route GET /api/form-fields/field-types
   * @access Private
   */
  async getFieldTypes(req, res) {
    try {
      const fieldTypes = await this.formFieldService.getFieldTypes();
      return apiResponse.successResponseWithData(res, 'Field types retrieved successfully.', fieldTypes);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Import form fields
   * @route POST /api/form-fields/import
   * @access Private (Admin only)
   */
  async importFormFields(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      if (!req.file) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', [{ msg: 'File is required' }]);
      }

      const { validateOnly = false, formType } = req.body;
      const result = await this.formFieldService.importFormFields(
        req.file.buffer,
        req.file.mimetype,
        formType,
        validateOnly === 'true',
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'Form fields import completed.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Export form fields
   * @route GET /api/form-fields/export
   * @access Private (Admin only)
   */
  async exportFormFields(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'csv', formType, fieldType, status } = req.query;
      const filters = {};
      
      if (formType) filters.formType = formType;
      if (fieldType) filters.fieldType = fieldType;
      if (status) filters.status = status;

      const exportData = await this.formFieldService.exportFormFields(filters, format);
      if (!exportData) {
        return apiResponse.notFoundResponse(res, 'No form fields found for export.');
      }

      res.setHeader('Content-Type', exportData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      return res.send(exportData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get form field statistics
   * @route GET /api/form-fields/stats
   * @access Private (Admin only)
   */
  async getFormFieldStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { groupBy = 'formType', formType } = req.query;
      const filters = {};
      
      if (formType) filters.formType = formType;

      const stats = await this.formFieldService.getFormFieldStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Form field statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Search form fields
   * @route GET /api/form-fields/search
   * @access Private
   */
  async searchFormFields(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { query: searchQuery, formType, fieldType, page = 1, limit = 10 } = req.query;
      
      if (!searchQuery) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', [{ msg: 'Search query is required' }]);
      }

      const filters = {};
      if (formType) filters.formType = formType;
      if (fieldType) filters.fieldType = fieldType;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { relevanceScore: -1, displayOrder: 1 }
      };

      const searchResults = await this.formFieldService.searchFormFields(searchQuery, filters, options);
      return apiResponse.successResponseWithData(res, 'Form fields search completed.', searchResults);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Bulk update form fields
   * @route PUT /api/form-fields/bulk-update
   * @access Private (Admin only)
   */
  async bulkUpdateFormFields(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { fieldIds, updateData } = req.body;
      const result = await this.formFieldService.bulkUpdateFormFields(
        fieldIds,
        {
          ...updateData,
          updatedBy: req.user.id
        }
      );
      
      return apiResponse.successResponseWithData(res, 'Form fields updated successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Generate form schema
   * @route GET /api/form-fields/schema/:formType
   * @access Private
   */
  async generateFormSchema(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { version, format = 'json-schema' } = req.query;
      const schema = await this.formFieldService.generateFormSchema(
        req.params.formType,
        version,
        format
      );
      
      if (!schema) {
        return apiResponse.notFoundResponse(res, 'Form type not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form schema generated successfully.', schema);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Preview form
   * @route GET /api/form-fields/preview/:formType
   * @access Private
   */
  async previewForm(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { version, theme = 'default' } = req.query;
      const preview = await this.formFieldService.previewForm(
        req.params.formType,
        version,
        theme
      );
      
      if (!preview) {
        return apiResponse.notFoundResponse(res, 'Form type not found.');
      }

      return apiResponse.successResponseWithData(res, 'Form preview generated successfully.', preview);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateFormFieldId = [
  param('id').isMongoId().withMessage('Invalid form field ID')
];

const validateFormType = [
  param('formType').isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required')
];

const validateCreateFormField = [
  body('fieldName').notEmpty().withMessage('Field name is required'),
  body('label').notEmpty().withMessage('Label is required'),
  body('formType').isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required'),
  body('fieldType').isIn(['text', 'number', 'email', 'password', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'date', 'datetime', 'time', 'file', 'hidden', 'calculated']).withMessage('Valid field type is required'),
  body('isRequired').optional().isBoolean().withMessage('Is required must be a boolean'),
  body('displayOrder').optional().isInt({ min: 1 }).withMessage('Display order must be a positive integer'),
  body('status').optional().isIn(['active', 'inactive', 'draft']).withMessage('Valid status is required'),
  body('validationRules').optional().isObject().withMessage('Validation rules must be an object'),
  body('options').optional().isArray().withMessage('Options must be an array'),
  body('conditionalLogic').optional().isObject().withMessage('Conditional logic must be an object'),
  body('defaultValue').optional(),
  body('placeholder').optional().isString().withMessage('Placeholder must be a string'),
  body('helpText').optional().isString().withMessage('Help text must be a string')
];

const validateUpdateFormField = [
  body('fieldName').optional().notEmpty().withMessage('Field name cannot be empty'),
  body('label').optional().notEmpty().withMessage('Label cannot be empty'),
  body('formType').optional().isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required'),
  body('fieldType').optional().isIn(['text', 'number', 'email', 'password', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'date', 'datetime', 'time', 'file', 'hidden', 'calculated']).withMessage('Valid field type is required'),
  body('isRequired').optional().isBoolean().withMessage('Is required must be a boolean'),
  body('displayOrder').optional().isInt({ min: 1 }).withMessage('Display order must be a positive integer'),
  body('status').optional().isIn(['active', 'inactive', 'draft']).withMessage('Valid status is required'),
  body('validationRules').optional().isObject().withMessage('Validation rules must be an object'),
  body('options').optional().isArray().withMessage('Options must be an array'),
  body('conditionalLogic').optional().isObject().withMessage('Conditional logic must be an object'),
  body('defaultValue').optional(),
  body('placeholder').optional().isString().withMessage('Placeholder must be a string'),
  body('helpText').optional().isString().withMessage('Help text must be a string')
];

const validateFormData = [
  body('formData').isObject().withMessage('Form data must be an object'),
  body('version').optional().isString().withMessage('Version must be a string')
];

const validateReorderFields = [
  body('fieldOrders').isArray({ min: 1 }).withMessage('Field orders array is required'),
  body('fieldOrders.*.fieldId').isMongoId().withMessage('Invalid field ID'),
  body('fieldOrders.*.displayOrder').isInt({ min: 1 }).withMessage('Display order must be a positive integer')
];

const validateCloneField = [
  body('newFieldName').notEmpty().withMessage('New field name is required'),
  body('newLabel').notEmpty().withMessage('New label is required'),
  body('targetFormType').optional().isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid target form type is required')
];

const validateUpdateOptions = [
  body('options').isArray().withMessage('Options must be an array'),
  body('options.*.value').notEmpty().withMessage('Option value is required'),
  body('options.*.label').notEmpty().withMessage('Option label is required'),
  body('options.*.isDefault').optional().isBoolean().withMessage('Is default must be a boolean')
];

const validateUpdateConditionalLogic = [
  body('conditionalLogic').isObject().withMessage('Conditional logic must be an object'),
  body('conditionalLogic.conditions').optional().isArray().withMessage('Conditions must be an array'),
  body('conditionalLogic.actions').optional().isArray().withMessage('Actions must be an array')
];

const validateBulkUpdate = [
  body('fieldIds').isArray({ min: 1 }).withMessage('Field IDs array is required'),
  body('fieldIds.*').isMongoId().withMessage('Invalid field ID'),
  body('updateData').isObject().withMessage('Update data must be an object')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('formType').optional().isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required'),
  query('fieldType').optional().isIn(['text', 'number', 'email', 'password', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'date', 'datetime', 'time', 'file', 'hidden', 'calculated']).withMessage('Valid field type is required'),
  query('status').optional().isIn(['active', 'inactive', 'draft']).withMessage('Valid status is required')
];

const validateSearchQuery = [
  query('query').notEmpty().withMessage('Search query is required'),
  query('formType').optional().isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required'),
  query('fieldType').optional().isIn(['text', 'number', 'email', 'password', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'date', 'datetime', 'time', 'file', 'hidden', 'calculated']).withMessage('Valid field type is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

const validateExportQuery = [
  query('format').optional().isIn(['csv', 'excel', 'json']).withMessage('Valid export format is required'),
  query('formType').optional().isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required'),
  query('fieldType').optional().isIn(['text', 'number', 'email', 'password', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'date', 'datetime', 'time', 'file', 'hidden', 'calculated']).withMessage('Valid field type is required'),
  query('status').optional().isIn(['active', 'inactive', 'draft']).withMessage('Valid status is required')
];

const validateStatsQuery = [
  query('groupBy').optional().isIn(['formType', 'fieldType', 'status', 'isRequired']).withMessage('Valid groupBy parameter is required'),
  query('formType').optional().isIn(['income_tax', 'corporate_tax', 'gst_return', 'sst_return', 'withholding_tax', 'stamp_duty', 'real_property_gains_tax', 'customs_declaration', 'company_registration', 'llp_registration', 'partnership_registration']).withMessage('Valid form type is required')
];

const validateConfigQuery = [
  query('version').optional().isString().withMessage('Version must be a string'),
  query('includeConditional').optional().isBoolean().withMessage('Include conditional must be a boolean')
];

const validateSchemaQuery = [
  query('version').optional().isString().withMessage('Version must be a string'),
  query('format').optional().isIn(['json-schema', 'yup', 'joi']).withMessage('Valid format is required')
];

const validatePreviewQuery = [
  query('version').optional().isString().withMessage('Version must be a string'),
  query('theme').optional().isIn(['default', 'modern', 'classic', 'minimal']).withMessage('Valid theme is required')
];

module.exports = {
  FormFieldController,
  validateFormFieldId,
  validateFormType,
  validateCreateFormField,
  validateUpdateFormField,
  validateFormData,
  validateReorderFields,
  validateCloneField,
  validateUpdateOptions,
  validateUpdateConditionalLogic,
  validateBulkUpdate,
  validatePaginationQuery,
  validateSearchQuery,
  validateExportQuery,
  validateStatsQuery,
  validateConfigQuery,
  validateSchemaQuery,
  validatePreviewQuery
};