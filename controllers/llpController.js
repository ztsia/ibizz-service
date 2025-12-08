const { body, param, query, validationResult } = require('express-validator');
const LlpService = require('../services/llpService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all LLP records
const getLlps = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, status, registrationNumber } = req.query;
    const filters = {};
    
    if (status) filters.status = status;
    if (registrationNumber) filters.registrationNumber = new RegExp(registrationNumber, 'i');

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await LlpService.getAllLlps(filters, options);
    return ApiResponse.success(res, 'LLP records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting LLP records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get LLP record by ID
const getLlp = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const llp = await LlpService.getLlpById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!llp) {
      return ApiResponse.error(res, 'LLP record not found', 404);
    }

    return ApiResponse.success(res, 'LLP record retrieved successfully', llp);
  } catch (error) {
    console.error('Error getting LLP record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new LLP record
const createLlp = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const llpData = {
      ...req.body,
      createdBy: req.user.id
    };

    const llp = await LlpService.createLlp(llpData);
    return ApiResponse.success(res, 'LLP record created successfully', llp, 201);
  } catch (error) {
    console.error('Error creating LLP record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update LLP record
const updateLlp = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const llp = await LlpService.updateLlp(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!llp) {
      return ApiResponse.error(res, 'LLP record not found', 404);
    }

    return ApiResponse.success(res, 'LLP record updated successfully', llp);
  } catch (error) {
    console.error('Error updating LLP record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete LLP record
const deleteLlp = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await LlpService.deleteLlp(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'LLP record not found', 404);
    }

    return ApiResponse.success(res, 'LLP record deleted successfully');
  } catch (error) {
    console.error('Error deleting LLP record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get LLPs by status
const getLlpsByStatus = async (req, res) => {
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

    const result = await LlpService.getLlpsByStatus(
      req.user.id,
      req.params.status,
      options
    );

    return ApiResponse.success(res, 'LLP records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting LLPs by status:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate LLP registration
const validateLlpRegistration = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await LlpService.validateLlpRegistration(
      req.body.registrationNumber,
      req.body.llpName,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'LLP registration validation completed', validationResult);
  } catch (error) {
    console.error('Error validating LLP registration:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get LLP partners
const getLlpPartners = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const partners = await LlpService.getLlpPartners(
      req.params.id,
      req.user.id
    );

    if (!partners) {
      return ApiResponse.error(res, 'LLP record not found', 404);
    }

    return ApiResponse.success(res, 'LLP partners retrieved successfully', partners);
  } catch (error) {
    console.error('Error getting LLP partners:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Add LLP partner
const addLlpPartner = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const partnerData = {
      ...req.body,
      addedBy: req.user.id
    };

    const result = await LlpService.addLlpPartner(
      req.params.id,
      partnerData,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'LLP record not found', 404);
    }

    return ApiResponse.success(res, 'Partner added successfully', result);
  } catch (error) {
    console.error('Error adding LLP partner:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Remove LLP partner
const removeLlpPartner = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const result = await LlpService.removeLlpPartner(
      req.params.id,
      req.params.partnerId,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'LLP or partner not found', 404);
    }

    return ApiResponse.success(res, 'Partner removed successfully');
  } catch (error) {
    console.error('Error removing LLP partner:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get LLP statistics
const getLlpStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { status } = req.query;
    const filters = {};
    
    if (status) filters.status = status;

    const statistics = await LlpService.getLlpStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting LLP statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateLlpCreation = [
  body('llpName').notEmpty().withMessage('LLP name is required'),
  body('registrationNumber').notEmpty().withMessage('Registration number is required'),
  body('incorporationDate').isISO8601().withMessage('Incorporation date must be a valid date'),
  body('address.street').notEmpty().withMessage('Street address is required'),
  body('address.city').notEmpty().withMessage('City is required'),
  body('address.state').notEmpty().withMessage('State is required'),
  body('address.postalCode').notEmpty().withMessage('Postal code is required')
];

const validateLlpUpdate = [
  param('id').isMongoId().withMessage('Invalid LLP ID'),
  body('llpName').optional().notEmpty().withMessage('LLP name cannot be empty'),
  body('registrationNumber').optional().notEmpty().withMessage('Registration number cannot be empty'),
  body('incorporationDate').optional().isISO8601().withMessage('Incorporation date must be a valid date')
];

const validateLlpId = [
  param('id').isMongoId().withMessage('Invalid LLP ID')
];

const validateStatus = [
  param('status').notEmpty().withMessage('Status is required')
];

const validatePartnerId = [
  param('id').isMongoId().withMessage('Invalid LLP ID'),
  param('partnerId').isMongoId().withMessage('Invalid partner ID')
];

const validatePartnerData = [
  param('id').isMongoId().withMessage('Invalid LLP ID'),
  body('name').notEmpty().withMessage('Partner name is required'),
  body('icNumber').notEmpty().withMessage('IC number is required'),
  body('contributionAmount').isFloat({ min: 0 }).withMessage('Contribution amount must be a positive number')
];

const validateRegistrationNumber = [
  body('registrationNumber').notEmpty().withMessage('Registration number is required'),
  body('llpName').optional().notEmpty().withMessage('LLP name cannot be empty')
];

module.exports = {
  createLlp,
  getLlps,
  getLlp,
  updateLlp,
  deleteLlp,
  getLlpsByStatus,
  validateLlpRegistration,
  getLlpPartners,
  addLlpPartner,
  removeLlpPartner,
  getLlpStatistics,
  validateLlpCreation,
  validateLlpUpdate,
  validateLlpId,
  validateStatus,
  validatePartnerId,
  validatePartnerData,
  validateRegistrationNumber
};