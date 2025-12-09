const { body, param, query, validationResult } = require('express-validator');
const EInvoiceService = require('../services/eInvoiceService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all e-invoice records
const getEInvoices = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, companyId, invoiceType, status } = req.query;
    const filters = {};
    
    if (companyId) filters.companyId = companyId;
    if (invoiceType) filters.invoiceType = invoiceType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await EInvoiceService.getAllEInvoices(filters, options);
    return ApiResponse.success(res, 'E-invoice records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting e-invoice records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get e-invoice record by ID
const getEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const invoice = await EInvoiceService.getEInvoiceById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!invoice) {
      return ApiResponse.error(res, 'E-invoice record not found', 404);
    }

    return ApiResponse.success(res, 'E-invoice record retrieved successfully', invoice);
  } catch (error) {
    console.error('Error getting e-invoice record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new e-invoice record
const createEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const invoiceData = {
      ...req.body,
      createdBy: req.user.id
    };

    const invoice = await EInvoiceService.createEInvoice(invoiceData);
    return ApiResponse.success(res, 'E-invoice record created successfully', invoice, 201);
  } catch (error) {
    console.error('Error creating e-invoice record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update e-invoice record
const updateEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const invoice = await EInvoiceService.updateEInvoice(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!invoice) {
      return ApiResponse.error(res, 'E-invoice record not found', 404);
    }

    return ApiResponse.success(res, 'E-invoice record updated successfully', invoice);
  } catch (error) {
    console.error('Error updating e-invoice record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete e-invoice record
const deleteEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await EInvoiceService.deleteEInvoice(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'E-invoice record not found', 404);
    }

    return ApiResponse.success(res, 'E-invoice record deleted successfully');
  } catch (error) {
    console.error('Error deleting e-invoice record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get e-invoices by company
const getEInvoicesByCompany = async (req, res) => {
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

    const result = await EInvoiceService.getAllEInvoices(filters, options);
    return ApiResponse.success(res, 'E-invoice records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting e-invoices by company:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get e-invoices by type
const getEInvoicesByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { invoiceType: req.params.invoiceType };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await EInvoiceService.getAllEInvoices(filters, options);
    return ApiResponse.success(res, 'E-invoice records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting e-invoices by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get e-invoices by status
const getEInvoicesByStatus = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { status: req.params.status };
    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await EInvoiceService.getAllEInvoices(filters, options);
    return ApiResponse.success(res, 'E-invoice records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting e-invoices by status:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate e-invoice
const validateEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await EInvoiceService.validateEInvoice(
      req.body.invoiceNumber,
      req.body.companyId,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'E-invoice validation completed', validationResult);
  } catch (error) {
    console.error('Error validating e-invoice:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Submit e-invoice to LHDN
const submitEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const result = await EInvoiceService.submitEInvoice(
      req.params.id,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'E-invoice record not found', 404);
    }

    return ApiResponse.success(res, 'E-invoice submitted successfully', result);
  } catch (error) {
    console.error('Error submitting e-invoice:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Cancel e-invoice
const cancelEInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const cancelData = {
      ...req.body,
      cancelledBy: req.user.id
    };

    const result = await EInvoiceService.cancelEInvoice(
      req.params.id,
      cancelData,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'E-invoice record not found', 404);
    }

    return ApiResponse.success(res, 'E-invoice cancelled successfully', result);
  } catch (error) {
    console.error('Error cancelling e-invoice:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get e-invoice statistics
const getEInvoiceStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { companyId, invoiceType, status } = req.query;
    const filters = {};
    
    if (companyId) filters.companyId = companyId;
    if (invoiceType) filters.invoiceType = invoiceType;
    if (status) filters.status = status;

    const statistics = await EInvoiceService.getEInvoiceStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting e-invoice statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateEInvoiceCreation = [
  body('companyId').isMongoId().withMessage('Valid company ID is required'),
  body('invoiceType').notEmpty().withMessage('Invoice type is required'),
  body('invoiceNumber').notEmpty().withMessage('Invoice number is required'),
  body('issueDate').isISO8601().withMessage('Issue date must be a valid date'),
  body('totalAmount').isFloat({ min: 0 }).withMessage('Total amount must be a positive number')
];

const validateEInvoiceUpdate = [
  param('id').isMongoId().withMessage('Invalid e-invoice ID'),
  body('invoiceType').optional().notEmpty().withMessage('Invoice type cannot be empty'),
  body('invoiceNumber').optional().notEmpty().withMessage('Invoice number cannot be empty'),
  body('issueDate').optional().isISO8601().withMessage('Issue date must be a valid date'),
  body('totalAmount').optional().isFloat({ min: 0 }).withMessage('Total amount must be a positive number')
];

const validateEInvoiceId = [
  param('id').isMongoId().withMessage('Invalid e-invoice ID')
];

const validateCompanyId = [
  param('companyId').isMongoId().withMessage('Invalid company ID')
];

const validateInvoiceType = [
  param('invoiceType').notEmpty().withMessage('Invoice type is required')
];

const validateSubmission = [
  param('id').isMongoId().withMessage('Invalid e-invoice ID')
];

const validateCancellation = [
  param('id').isMongoId().withMessage('Invalid e-invoice ID'),
  body('cancellationReason').notEmpty().withMessage('Cancellation reason is required')
];

module.exports = {
  createEInvoice,
  getEInvoices,
  getEInvoice,
  updateEInvoice,
  deleteEInvoice,
  getEInvoicesByCompany,
  getEInvoicesByType,
  getEInvoicesByStatus,
  validateEInvoice,
  submitEInvoice,
  cancelEInvoice,
  getEInvoiceStatistics,
  validateEInvoiceCreation,
  validateEInvoiceUpdate,
  validateEInvoiceId,
  validateCompanyId,
  validateInvoiceType,
  validateSubmission,
  validateCancellation
};