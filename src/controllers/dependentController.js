const { body, param, query, validationResult } = require('express-validator');
const DependentService = require('../services/dependentService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all dependent records
const getDependents = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, clientId, relationship, isEligible } = req.query;
    const filters = {};
    
    if (clientId) filters.clientId = clientId;
    if (relationship) filters.relationship = relationship;
    if (isEligible !== undefined) filters.isEligibleForRelief = isEligible === 'true';

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await DependentService.getAllDependents(filters, options);
    return ApiResponse.success(res, 'Dependent records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting dependent records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get dependent record by ID
const getDependent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const dependent = await DependentService.getDependentById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!dependent) {
      return ApiResponse.error(res, 'Dependent record not found', 404);
    }

    return ApiResponse.success(res, 'Dependent record retrieved successfully', dependent);
  } catch (error) {
    console.error('Error getting dependent record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new dependent record
const createDependent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const dependentData = {
      ...req.body,
      createdBy: req.user.id
    };

    const dependent = await DependentService.createDependent(dependentData);
    return ApiResponse.success(res, 'Dependent record created successfully', dependent, 201);
  } catch (error) {
    console.error('Error creating dependent record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update dependent record
const updateDependent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const dependent = await DependentService.updateDependent(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!dependent) {
      return ApiResponse.error(res, 'Dependent record not found', 404);
    }

    return ApiResponse.success(res, 'Dependent record updated successfully', dependent);
  } catch (error) {
    console.error('Error updating dependent record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete dependent record
const deleteDependent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await DependentService.deleteDependent(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Dependent record not found', 404);
    }

    return ApiResponse.success(res, 'Dependent record deleted successfully');
  } catch (error) {
    console.error('Error deleting dependent record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get dependent records by client
const getDependentsByClient = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10 } = req.query;
    const filters = { clientId: req.params.clientId };

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await DependentService.getDependentsByClient(
      req.params.clientId,
      options,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Dependent records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting dependent records by client:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get dependent records by relationship
const getDependentsByRelationship = async (req, res) => {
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

    const result = await DependentService.getDependentsByRelationship(
      req.user.id,
      req.params.relationship,
      options
    );

    return ApiResponse.success(res, 'Dependent records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting dependent records by relationship:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get eligible dependents
const getEligibleDependents = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const eligibleDependents = await DependentService.getEligibleDependents(
      req.user.id
    );

    return ApiResponse.success(res, 'Eligible dependents retrieved successfully', eligibleDependents);
  } catch (error) {
    console.error('Error getting eligible dependents:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get dependent relief summary
const getDependentReliefSummary = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const summary = await DependentService.getDependentReliefSummary(
      req.user.id
    );

    return ApiResponse.success(res, 'Dependent relief summary retrieved successfully', summary);
  } catch (error) {
    console.error('Error getting dependent relief summary:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get dependent statistics
const getDependentStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { relationship, clientId } = req.query;
    const filters = {};
    
    if (relationship) filters.relationship = relationship;
    if (clientId) filters.clientId = clientId;

    const statistics = await DependentService.getDependentStatistics(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting dependent statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get dependent records by type
const getDependentsByType = async (req, res) => {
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

    const result = await DependentService.getDependentsByType(
      req.user.id,
      req.params.dependentType,
      options
    );

    return ApiResponse.success(res, 'Dependent records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting dependent records by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate dependent eligibility
const validateDependentEligibility = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const eligibilityResult = await DependentService.validateDependentEligibility(
      req.body,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Dependent eligibility validation completed', eligibilityResult);
  } catch (error) {
    console.error('Error validating dependent eligibility:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Calculate dependent relief
const calculateDependentRelief = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const reliefCalculation = await DependentService.calculateDependentRelief(
      req.body.dependentId || req.body.dependents,
      req.body.taxYear,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Dependent relief calculated successfully', reliefCalculation);
  } catch (error) {
    console.error('Error calculating dependent relief:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateDependentCreation = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('name').notEmpty().withMessage('Dependent name is required'),
  body('relationship').notEmpty().withMessage('Relationship is required'),
  body('dateOfBirth').isISO8601().withMessage('Date of birth must be a valid date'),
  body('icNumber').optional().notEmpty().withMessage('IC number cannot be empty')
];

const validateDependentUpdate = [
  param('id').isMongoId().withMessage('Invalid dependent ID'),
  body('name').optional().notEmpty().withMessage('Dependent name cannot be empty'),
  body('relationship').optional().notEmpty().withMessage('Relationship cannot be empty'),
  body('dateOfBirth').optional().isISO8601().withMessage('Date of birth must be a valid date'),
  body('icNumber').optional().notEmpty().withMessage('IC number cannot be empty')
];

const validateDependentId = [
  param('id').isMongoId().withMessage('Invalid dependent ID')
];

const validateClientId = [
  param('clientId').isMongoId().withMessage('Invalid client ID')
];

const validateRelationship = [
  param('relationship').notEmpty().withMessage('Relationship is required')
];

module.exports = {
  createDependent,
  getDependents,
  getDependent,
  updateDependent,
  deleteDependent,
  getDependentsByClient,
  getDependentsByRelationship,
  getDependentsByType,
  getEligibleDependents,
  getDependentReliefSummary,
  getDependentStatistics,
  validateDependentEligibility,
  calculateDependentRelief,
  validateDependentCreation,
  validateDependentUpdate,
  validateDependentId,
  validateClientId,
  validateRelationship
};