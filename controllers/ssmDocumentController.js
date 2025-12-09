const { body, param, query, validationResult } = require('express-validator');
const SsmDocumentService = require('../services/ssmDocumentService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all SSM document records
const getSsmDocuments = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, companyId, documentType, status } = req.query;
    const filters = {};
    
    if (companyId) filters.companyId = companyId;
    if (documentType) filters.documentType = documentType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await SsmDocumentService.getAllSsmDocuments(filters, options);
    return ApiResponse.success(res, 'SSM document records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting SSM document records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get SSM document record by ID
const getSsmDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const document = await SsmDocumentService.getSsmDocumentById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!document) {
      return ApiResponse.error(res, 'SSM document record not found', 404);
    }

    return ApiResponse.success(res, 'SSM document record retrieved successfully', document);
  } catch (error) {
    console.error('Error getting SSM document record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new SSM document record
const createSsmDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const documentData = {
      ...req.body,
      createdBy: req.user.id
    };

    const document = await SsmDocumentService.createSsmDocument(documentData);
    return ApiResponse.success(res, 'SSM document record created successfully', document, 201);
  } catch (error) {
    console.error('Error creating SSM document record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update SSM document record
const updateSsmDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const document = await SsmDocumentService.updateSsmDocument(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!document) {
      return ApiResponse.error(res, 'SSM document record not found', 404);
    }

    return ApiResponse.success(res, 'SSM document record updated successfully', document);
  } catch (error) {
    console.error('Error updating SSM document record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete SSM document record
const deleteSsmDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await SsmDocumentService.deleteSsmDocument(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'SSM document record not found', 404);
    }

    return ApiResponse.success(res, 'SSM document record deleted successfully');
  } catch (error) {
    console.error('Error deleting SSM document record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get SSM documents by company
const getSsmDocumentsByCompany = async (req, res) => {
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

    const result = await SsmDocumentService.getAllSsmDocuments(filters, options);
    return ApiResponse.success(res, 'SSM document records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting SSM documents by company:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get SSM documents by type
const getSsmDocumentsByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { documentType: req.params.documentType };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await SsmDocumentService.getAllSsmDocuments(filters, options);
    return ApiResponse.success(res, 'SSM document records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting SSM documents by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate SSM document
const validateSsmDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await SsmDocumentService.validateSsmDocument(
      req.body.documentNumber,
      req.body.companyName,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'SSM document validation completed', validationResult);
  } catch (error) {
    console.error('Error validating SSM document:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Renew SSM document
const renewSsmDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const renewalData = {
      ...req.body,
      renewedBy: req.user.id
    };

    const result = await SsmDocumentService.renewSsmDocument(
      req.params.id,
      renewalData,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'SSM document record not found', 404);
    }

    return ApiResponse.success(res, 'SSM document renewed successfully', result);
  } catch (error) {
    console.error('Error renewing SSM document:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get SSM document statistics
const getSsmDocumentStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { companyId, documentType, status } = req.query;
    const filters = {};
    
    if (companyId) filters.companyId = companyId;
    if (documentType) filters.documentType = documentType;
    if (status) filters.status = status;

    const statistics = await SsmDocumentService.getSsmDocumentStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting SSM document statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateSsmDocumentCreation = [
  body('companyId').isMongoId().withMessage('Valid company ID is required'),
  body('documentType').notEmpty().withMessage('Document type is required'),
  body('documentNumber').notEmpty().withMessage('Document number is required'),
  body('issueDate').isISO8601().withMessage('Issue date must be a valid date'),
  body('expiryDate').isISO8601().withMessage('Expiry date must be a valid date')
];

const validateSsmDocumentUpdate = [
  param('id').isMongoId().withMessage('Invalid SSM document ID'),
  body('documentType').optional().notEmpty().withMessage('Document type cannot be empty'),
  body('documentNumber').optional().notEmpty().withMessage('Document number cannot be empty'),
  body('issueDate').optional().isISO8601().withMessage('Issue date must be a valid date'),
  body('expiryDate').optional().isISO8601().withMessage('Expiry date must be a valid date')
];

const validateSsmDocumentId = [
  param('id').isMongoId().withMessage('Invalid SSM document ID')
];

const validateCompanyId = [
  param('companyId').isMongoId().withMessage('Invalid company ID')
];

const validateDocumentType = [
  param('documentType').notEmpty().withMessage('Document type is required')
];

const validateDocumentValidation = [
  body('documentNumber').notEmpty().withMessage('Document number is required'),
  body('companyName').optional().notEmpty().withMessage('Company name cannot be empty')
];

const validateRenewal = [
  param('id').isMongoId().withMessage('Invalid SSM document ID'),
  body('renewalDate').isISO8601().withMessage('Renewal date must be a valid date'),
  body('newExpiryDate').isISO8601().withMessage('New expiry date must be a valid date')
];

module.exports = {
  createSsmDocument,
  getSsmDocuments,
  getSsmDocument,
  updateSsmDocument,
  deleteSsmDocument,
  getSsmDocumentsByCompany,
  getSsmDocumentsByType,
  validateSsmDocument,
  renewSsmDocument,
  getSsmDocumentStatistics,
  validateSsmDocumentCreation,
  validateSsmDocumentUpdate,
  validateSsmDocumentId,
  validateCompanyId,
  validateDocumentType,
  validateDocumentValidation,
  validateRenewal
};