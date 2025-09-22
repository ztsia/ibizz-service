const { body, param, query, validationResult } = require('express-validator');
const AssetService = require('../services/assetService');
const { ApiResponse } = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get all asset records
const getAssets = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { page = 1, limit = 10, clientId, assetType, isActive } = req.query;
    const filters = {};
    
    if (clientId) filters.clientId = clientId;
    if (assetType) filters.assetType = assetType;
    if (isActive !== undefined) filters.isActive = isActive === 'true';

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await AssetService.getAllAssets(filters, options);
    return ApiResponse.success(res, 'Asset records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting asset records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get asset record by ID
const getAsset = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const asset = await AssetService.getAssetById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    if (!asset) {
      return ApiResponse.error(res, 'Asset record not found', 404);
    }

    return ApiResponse.success(res, 'Asset record retrieved successfully', asset);
  } catch (error) {
    console.error('Error getting asset record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new asset record
const createAsset = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const assetData = {
      ...req.body,
      createdBy: req.user.id
    };

    const asset = await AssetService.createAsset(assetData);
    return ApiResponse.success(res, 'Asset record created successfully', asset, 201);
  } catch (error) {
    console.error('Error creating asset record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update asset record
const updateAsset = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const asset = await AssetService.updateAsset(
      req.params.id,
      updateData,
      req.user.id
    );

    if (!asset) {
      return ApiResponse.error(res, 'Asset record not found', 404);
    }

    return ApiResponse.success(res, 'Asset record updated successfully', asset);
  } catch (error) {
    console.error('Error updating asset record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete asset record
const deleteAsset = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const deleted = await AssetService.deleteAsset(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return ApiResponse.error(res, 'Asset record not found', 404);
    }

    return ApiResponse.success(res, 'Asset record deleted successfully');
  } catch (error) {
    console.error('Error deleting asset record:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get asset records by client
const getAssetsByClient = async (req, res) => {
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

    const result = await AssetService.getAssetsByClient(
      req.params.clientId,
      options,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Asset records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting asset records by client:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get asset records by type
const getAssetsByType = async (req, res) => {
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

    const result = await AssetService.getAssetsByType(
      req.user.id,
      req.params.assetType,
      options
    );

    return ApiResponse.success(res, 'Asset records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting asset records by type:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Calculate asset depreciation
const calculateDepreciation = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const depreciation = await AssetService.calculateDepreciation(
      req.params.id,
      req.user.id,
      req.body.year
    );

    if (!depreciation) {
      return ApiResponse.error(res, 'Asset record not found', 404);
    }

    return ApiResponse.success(res, 'Depreciation calculated successfully', depreciation);
  } catch (error) {
    console.error('Error calculating depreciation:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get asset statistics
const getAssetStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { assetType, clientId } = req.query;
    const filters = {};
    
    if (assetType) filters.assetType = assetType;
    if (clientId) filters.clientId = clientId;

    const statistics = await AssetService.getAssetSummary(
      req.user.id,
      filters,
      req.user.role
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting asset statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get asset valuation
const getAssetValuation = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const valuation = await AssetService.getAssetValuation(
      req.params.id,
      req.user.id,
      req.user.role
    );

    if (!valuation) {
      return ApiResponse.error(res, 'Asset record not found', 404);
    }

    return ApiResponse.success(res, 'Asset valuation retrieved successfully', valuation);
  } catch (error) {
    console.error('Error getting asset valuation:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validation middleware
const validateAssetCreation = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('assetType').notEmpty().withMessage('Asset type is required'),
  body('name').notEmpty().withMessage('Asset name is required'),
  body('purchasePrice').isFloat({ min: 0 }).withMessage('Purchase price must be a positive number'),
  body('purchaseDate').isISO8601().withMessage('Purchase date must be a valid date')
];

const validateAssetUpdate = [
  param('id').isMongoId().withMessage('Invalid asset ID'),
  body('assetType').optional().notEmpty().withMessage('Asset type cannot be empty'),
  body('name').optional().notEmpty().withMessage('Asset name cannot be empty'),
  body('purchasePrice').optional().isFloat({ min: 0 }).withMessage('Purchase price must be a positive number'),
  body('purchaseDate').optional().isISO8601().withMessage('Purchase date must be a valid date')
];

const validateAssetId = [
  param('id').isMongoId().withMessage('Invalid asset ID')
];

const validateClientId = [
  param('clientId').isMongoId().withMessage('Invalid client ID')
];

const validateAssetType = [
  param('assetType').notEmpty().withMessage('Asset type is required')
];

const validateDepreciationCalculation = [
  param('id').isMongoId().withMessage('Invalid asset ID'),
  body('year').optional().isInt({ min: 1900, max: 2100 }).withMessage('Year must be between 1900 and 2100')
];

module.exports = {
  createAsset,
  getAssets,
  getAsset,
  updateAsset,
  deleteAsset,
  getAssetsByClient,
  getAssetsByType,
  calculateDepreciation,
  getAssetStatistics,
  getAssetValuation,
  validateAssetCreation,
  validateAssetUpdate,
  validateAssetId,
  validateClientId,
  validateAssetType,
  validateDepreciationCalculation
};