const { body, param, query, validationResult } = require('express-validator');
const PartnershipService = require('../services/partnershipService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all partnership records
const getPartnerships = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, partnershipType, status } = req.query;
    const filters = {};
    
    if (partnershipType) filters.partnershipType = partnershipType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await PartnershipService.getAllPartnerships(filters, options);
    return ApiResponse.success(res, 'Partnership records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting partnership records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get partnership record by ID
const getPartnership = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const partnership = await PartnershipService.getPartnershipById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!partnership) {
      return ApiResponse.error(res, 'Partnership record not found', 404);
    }

    return ApiResponse.success(res, 'Partnership record retrieved successfully', partnership);
  } catch (error) {
    console.error('Error getting partnership record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new partnership record
const createPartnership = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const partnershipData = {
      ...req.body,
      createdBy: req.user.id
    };

    const partnership = await PartnershipService.createPartnership(partnershipData);
    return ApiResponse.success(res, 'Partnership record created successfully', partnership, 201);
  } catch (error) {
    console.error('Error creating partnership record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update partnership record
const updatePartnership = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const partnership = await PartnershipService.updatePartnership(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!partnership) {
      return ApiResponse.error(res, 'Partnership record not found', 404);
    }

    return ApiResponse.success(res, 'Partnership record updated successfully', partnership);
  } catch (error) {
    console.error('Error updating partnership record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete partnership record
const deletePartnership = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await PartnershipService.deletePartnership(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Partnership record not found', 404);
    }

    return ApiResponse.success(res, 'Partnership record deleted successfully');
  } catch (error) {
    console.error('Error deleting partnership record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get partnerships by type
const getPartnershipsByType = async (req, res) => {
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

    const result = await PartnershipService.getPartnershipsByType(
      req.user.id,
      req.params.partnershipType,
      options
    );

    return ApiResponse.success(res, 'Partnership records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting partnerships by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get partnerships by status
const getPartnershipsByStatus = async (req, res) => {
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

    const result = await PartnershipService.getPartnershipsByStatus(
      req.user.id,
      req.params.status,
      options
    );

    return ApiResponse.success(res, 'Partnership records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting partnerships by status:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate partnership registration
const validatePartnershipRegistration = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await PartnershipService.validatePartnershipRegistration(
      req.body.registrationNumber,
      req.body.partnershipName,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Partnership registration validation completed', validationResult);
  } catch (error) {
    console.error('Error validating partnership registration:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get partnership partners
const getPartnershipPartners = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const partners = await PartnershipService.getPartnershipPartners(
      req.params.id,
      req.user.id
    );

    if (!partners) {
      return ApiResponse.error(res, 'Partnership record not found', 404);
    }

    return ApiResponse.success(res, 'Partnership partners retrieved successfully', partners);
  } catch (error) {
    console.error('Error getting partnership partners:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Add partner to partnership
const addPartner = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const partnerData = {
      ...req.body,
      addedBy: req.user.id
    };

    const result = await PartnershipService.addPartner(
      req.params.id,
      partnerData,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'Partnership record not found', 404);
    }

    return ApiResponse.success(res, 'Partner added successfully', result);
  } catch (error) {
    console.error('Error adding partner:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Remove partner from partnership
const removePartner = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const result = await PartnershipService.removePartner(
      req.params.id,
      req.params.partnerId,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'Partnership or partner not found', 404);
    }

    return ApiResponse.success(res, 'Partner removed successfully');
  } catch (error) {
    console.error('Error removing partner:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update partner share
const updatePartnerShare = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const result = await PartnershipService.updatePartnerShare(
      req.params.id,
      req.params.partnerId,
      req.body.sharePercentage,
      req.user.id
    );

    if (!result) {
      return ApiResponse.error(res, 'Partnership or partner not found', 404);
    }

    return ApiResponse.success(res, 'Partner share updated successfully', result);
  } catch (error) {
    console.error('Error updating partner share:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get partnership statistics
const getPartnershipStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { partnershipType, status } = req.query;
    const filters = {};
    
    if (partnershipType) filters.partnershipType = partnershipType;
    if (status) filters.status = status;

    const statistics = await PartnershipService.getPartnershipStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting partnership statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validatePartnershipCreation = [
  body('partnershipName').notEmpty().withMessage('Partnership name is required'),
  body('registrationNumber').notEmpty().withMessage('Registration number is required'),
  body('partnershipType').notEmpty().withMessage('Partnership type is required'),
  body('establishmentDate').isISO8601().withMessage('Establishment date must be a valid date'),
  body('address.street').notEmpty().withMessage('Street address is required'),
  body('address.city').notEmpty().withMessage('City is required'),
  body('address.state').notEmpty().withMessage('State is required'),
  body('address.postalCode').notEmpty().withMessage('Postal code is required')
];

const validatePartnershipUpdate = [
  param('id').isMongoId().withMessage('Invalid partnership ID'),
  body('partnershipName').optional().notEmpty().withMessage('Partnership name cannot be empty'),
  body('registrationNumber').optional().notEmpty().withMessage('Registration number cannot be empty'),
  body('partnershipType').optional().notEmpty().withMessage('Partnership type cannot be empty'),
  body('establishmentDate').optional().isISO8601().withMessage('Establishment date must be a valid date')
];

const validatePartnershipId = [
  param('id').isMongoId().withMessage('Invalid partnership ID')
];

const validatePartnershipType = [
  param('partnershipType').notEmpty().withMessage('Partnership type is required')
];

const validateStatus = [
  param('status').notEmpty().withMessage('Status is required')
];

const validatePartnerId = [
  param('id').isMongoId().withMessage('Invalid partnership ID'),
  param('partnerId').isMongoId().withMessage('Invalid partner ID')
];

const validatePartnerData = [
  param('id').isMongoId().withMessage('Invalid partnership ID'),
  body('name').notEmpty().withMessage('Partner name is required'),
  body('icNumber').notEmpty().withMessage('IC number is required'),
  body('sharePercentage').isFloat({ min: 0, max: 100 }).withMessage('Share percentage must be between 0 and 100')
];

const validateRegistrationNumber = [
  body('registrationNumber').notEmpty().withMessage('Registration number is required'),
  body('partnershipName').optional().notEmpty().withMessage('Partnership name cannot be empty')
];

const validateShareUpdate = [
  param('id').isMongoId().withMessage('Invalid partnership ID'),
  param('partnerId').isMongoId().withMessage('Invalid partner ID'),
  body('sharePercentage').isFloat({ min: 0, max: 100 }).withMessage('Share percentage must be between 0 and 100')
];

module.exports = {
  createPartnership,
  getPartnerships,
  getPartnership,
  updatePartnership,
  deletePartnership,
  getPartnershipsByType,
  getPartnershipsByStatus,
  validatePartnershipRegistration,
  getPartnershipPartners,
  addPartner,
  removePartner,
  updatePartnerShare,
  getPartnershipStatistics,
  validatePartnershipCreation,
  validatePartnershipUpdate,
  validatePartnershipId,
  validatePartnershipType,
  validateStatus,
  validatePartnerId,
  validatePartnerData,
  validateRegistrationNumber,
  validateShareUpdate
};