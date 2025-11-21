const { body, param, query, validationResult } = require('express-validator');
const FormFieldService = require('../services/formFieldService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

const formFieldService = new FormFieldService();

// Get all form fields
const getFormFields = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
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

    const formFields = await formFieldService.getAllFormFields(filters, options);
    return ApiResponse.success(res, 'Form fields retrieved successfully', formFields);
  } catch (error) {
    console.error('Error getting form fields:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get form field by ID
const getFormField = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formField = await formFieldService.getFormFieldById(req.params.id);
    if (!formField) {
      return ApiResponse.error(res, 'Form field not found', 404);
    }

    return ApiResponse.success(res, 'Form field retrieved successfully', formField);
  } catch (error) {
    console.error('Error getting form field:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new form field
const createFormField = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formFieldData = {
      ...req.body,
      createdBy: req.user.id
    };

    const formField = await formFieldService.createFormField(formFieldData);
    return ApiResponse.success(res, 'Form field created successfully', formField, 201);
  } catch (error) {
    console.error('Error creating form field:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update form field
const updateFormField = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const formField = await formFieldService.updateFormField(req.params.id, updateData);
    if (!formField) {
      return ApiResponse.error(res, 'Form field not found', 404);
    }

    return ApiResponse.success(res, 'Form field updated successfully', formField);
  } catch (error) {
    console.error('Error updating form field:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete form field
const deleteFormField = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formField = await formFieldService.deleteFormField(req.params.id);
    if (!formField) {
      return ApiResponse.error(res, 'Form field not found', 404);
    }

    return ApiResponse.success(res, 'Form field deleted successfully');
  } catch (error) {
    console.error('Error deleting form field:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get form fields by form
const getFormFieldsByForm = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 50, status = 'active', includeInactive = false } = req.query;
    const filters = { formId: req.params.formId };
    
    if (!includeInactive) {
      filters.status = status;
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { displayOrder: 1, fieldName: 1 }
    };

    const formFields = await formFieldService.getFormFieldsByForm(req.params.formId, filters, options);
    return ApiResponse.success(res, 'Form fields retrieved successfully', formFields);
  } catch (error) {
    console.error('Error getting form fields by form:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get form fields by type
const getFormFieldsByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 50, status = 'active', includeInactive = false } = req.query;
    const filters = { fieldType: req.params.fieldType };
    
    if (!includeInactive) {
      filters.status = status;
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { displayOrder: 1, fieldName: 1 }
    };

    const formFields = await formFieldService.getFormFieldsByType(req.params.fieldType, filters, options);
    return ApiResponse.success(res, 'Form fields retrieved successfully', formFields);
  } catch (error) {
    console.error('Error getting form fields by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate form field
const validateFormField = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await formFieldService.validateFormField(
      req.body.fieldId,
      req.body.fieldData,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form field validation completed', validationResult);
  } catch (error) {
    console.error('Error validating form field:', error);
    if (error.message === 'FORM_FIELD_NOT_FOUND') {
      return ApiResponse.error(res, 'Form field not found', 404);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get form field statistics
const getFormFieldStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { groupBy, formType } = req.query;
    const filters = {};
    
    if (formType) filters.formType = formType;

    const statistics = await formFieldService.getFormFieldStatistics(
      filters,
      groupBy,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting form field statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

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
  body('status').optional().isIn(['active', 'inactive', 'draft']).withMessage('Valid status is required')
];

const validateUpdateFormField = [
  param('id').isMongoId().withMessage('Invalid form field ID'),
  body('fieldName').optional().notEmpty().withMessage('Field name cannot be empty'),
  body('label').optional().notEmpty().withMessage('Label cannot be empty'),
  body('fieldType').optional().isIn(['text', 'number', 'email', 'password', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'date', 'datetime', 'time', 'file', 'hidden', 'calculated']).withMessage('Valid field type is required'),
  body('isRequired').optional().isBoolean().withMessage('Is required must be a boolean'),
  body('displayOrder').optional().isInt({ min: 1 }).withMessage('Display order must be a positive integer'),
  body('status').optional().isIn(['active', 'inactive', 'draft']).withMessage('Valid status is required')
];

const validateFormFieldValidation = [
  body('fieldId').isMongoId().withMessage('Invalid field ID'),
  body('fieldData').isObject().withMessage('Field data must be an object')
];

module.exports = {
  createFormField,
  getFormFields,
  getFormField,
  updateFormField,
  deleteFormField,
  getFormFieldsByForm,
  getFormFieldsByType,
  validateFormField,
  getFormFieldStatistics,
  validateFormFieldId,
  validateFormType,
  validateCreateFormField,
  validateUpdateFormField,
  validateFormFieldValidation
};