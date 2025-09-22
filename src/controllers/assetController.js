const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const AssetService = require('../services/assetService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorization');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * @swagger
 * components:
 *   schemas:
 *     Asset:
 *       type: object
 *       required:
 *         - userId
 *         - type
 *         - name
 *         - purchasePrice
 *         - purchaseDate
 *       properties:
 *         _id:
 *           type: string
 *           description: Unique identifier for the asset record
 *         userId:
 *           type: string
 *           description: ID of the user who owns this asset
 *         type:
 *           type: string
 *           enum: [property, vehicle, equipment, investment, intellectual_property, other]
 *           description: Type of asset
 *         name:
 *           type: string
 *           description: Name or description of the asset
 *         purchasePrice:
 *           type: number
 *           description: Original purchase price of the asset
 *         currentValue:
 *           type: number
 *           description: Current market value of the asset
 *         purchaseDate:
 *           type: string
 *           format: date
 *           description: Date when the asset was purchased
 *         currency:
 *           type: string
 *           default: MYR
 *           description: Currency of the asset values
 *         depreciationMethod:
 *           type: string
 *           enum: [straight_line, declining_balance, units_of_production, none]
 *           description: Depreciation method used
 *         usefulLife:
 *           type: number
 *           description: Useful life of the asset in years
 *         salvageValue:
 *           type: number
 *           description: Expected salvage value at end of useful life
 *         location:
 *           type: string
 *           description: Physical location of the asset
 *         serialNumber:
 *           type: string
 *           description: Serial number or unique identifier
 *         isActive:
 *           type: boolean
 *           default: true
 *           description: Whether the asset is currently active
 *         documents:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of document IDs related to this asset
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/asset:
 *   get:
 *     summary: Get all asset records for authenticated user
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [property, vehicle, equipment, investment, intellectual_property, other]
 *         description: Filter by asset type
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: Asset records retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Asset'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     pages:
 *                       type: integer
 */
const getAllAssets = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('type').optional().isIn(['property', 'vehicle', 'equipment', 'investment', 'intellectual_property', 'other']).withMessage('Invalid asset type'),
    query('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { page = 1, limit = 10, type, isActive } = req.query;
      const userId = req.user.id;
      
      const filters = { userId };
      if (type) filters.type = type;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const result = await AssetService.getAllAssets(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      });

      return apiResponse.success(res, 'Asset records retrieved successfully', result.data, result.pagination);
    } catch (error) {
      console.error('Error in getAllAssets:', error);
      return apiResponse.error(res, 'Failed to retrieve asset records', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/asset/{id}:
 *   get:
 *     summary: Get asset record by ID
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Asset record ID
 *     responses:
 *       200:
 *         description: Asset record retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Asset'
 *       404:
 *         description: Asset record not found
 */
const getAssetById = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid asset ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const asset = await AssetService.getAssetById(id, userId);
      if (!asset) {
        return apiResponse.notFound(res, 'Asset record not found');
      }

      return apiResponse.success(res, 'Asset record retrieved successfully', asset);
    } catch (error) {
      console.error('Error in getAssetById:', error);
      return apiResponse.error(res, 'Failed to retrieve asset record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/asset:
 *   post:
 *     summary: Create a new asset record
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - name
 *               - purchasePrice
 *               - purchaseDate
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [property, vehicle, equipment, investment, intellectual_property, other]
 *               name:
 *                 type: string
 *               purchasePrice:
 *                 type: number
 *                 minimum: 0
 *               currentValue:
 *                 type: number
 *                 minimum: 0
 *               purchaseDate:
 *                 type: string
 *                 format: date
 *               currency:
 *                 type: string
 *                 default: MYR
 *               depreciationMethod:
 *                 type: string
 *                 enum: [straight_line, declining_balance, units_of_production, none]
 *               usefulLife:
 *                 type: number
 *                 minimum: 1
 *               salvageValue:
 *                 type: number
 *                 minimum: 0
 *               location:
 *                 type: string
 *               serialNumber:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Asset record created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Asset'
 */
const createAsset = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    body('type').isIn(['property', 'vehicle', 'equipment', 'investment', 'intellectual_property', 'other']).withMessage('Invalid asset type'),
    body('name').notEmpty().withMessage('Asset name is required'),
    body('purchasePrice').isFloat({ min: 0 }).withMessage('Purchase price must be a positive number'),
    body('currentValue').optional().isFloat({ min: 0 }).withMessage('Current value must be a positive number'),
    body('purchaseDate').isISO8601().withMessage('Purchase date must be a valid date'),
    body('currency').optional().isString().withMessage('Currency must be a string'),
    body('depreciationMethod').optional().isIn(['straight_line', 'declining_balance', 'units_of_production', 'none']).withMessage('Invalid depreciation method'),
    body('usefulLife').optional().isInt({ min: 1 }).withMessage('Useful life must be a positive integer'),
    body('salvageValue').optional().isFloat({ min: 0 }).withMessage('Salvage value must be a positive number'),
    body('location').optional().isString().withMessage('Location must be a string'),
    body('serialNumber').optional().isString().withMessage('Serial number must be a string'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const assetData = {
        ...req.body,
        userId: req.user.id
      };

      const asset = await AssetService.createAsset(assetData);
      return apiResponse.created(res, 'Asset record created successfully', asset);
    } catch (error) {
      console.error('Error in createAsset:', error);
      return apiResponse.error(res, 'Failed to create asset record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/asset/{id}:
 *   put:
 *     summary: Update asset record
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Asset record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [property, vehicle, equipment, investment, intellectual_property, other]
 *               name:
 *                 type: string
 *               purchasePrice:
 *                 type: number
 *                 minimum: 0
 *               currentValue:
 *                 type: number
 *                 minimum: 0
 *               purchaseDate:
 *                 type: string
 *                 format: date
 *               currency:
 *                 type: string
 *               depreciationMethod:
 *                 type: string
 *                 enum: [straight_line, declining_balance, units_of_production, none]
 *               usefulLife:
 *                 type: number
 *                 minimum: 1
 *               salvageValue:
 *                 type: number
 *                 minimum: 0
 *               location:
 *                 type: string
 *               serialNumber:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Asset record updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Asset'
 *       404:
 *         description: Asset record not found
 */
const updateAsset = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid asset ID'),
    body('type').optional().isIn(['property', 'vehicle', 'equipment', 'investment', 'intellectual_property', 'other']).withMessage('Invalid asset type'),
    body('name').optional().notEmpty().withMessage('Asset name cannot be empty'),
    body('purchasePrice').optional().isFloat({ min: 0 }).withMessage('Purchase price must be a positive number'),
    body('currentValue').optional().isFloat({ min: 0 }).withMessage('Current value must be a positive number'),
    body('purchaseDate').optional().isISO8601().withMessage('Purchase date must be a valid date'),
    body('currency').optional().isString().withMessage('Currency must be a string'),
    body('depreciationMethod').optional().isIn(['straight_line', 'declining_balance', 'units_of_production', 'none']).withMessage('Invalid depreciation method'),
    body('usefulLife').optional().isInt({ min: 1 }).withMessage('Useful life must be a positive integer'),
    body('salvageValue').optional().isFloat({ min: 0 }).withMessage('Salvage value must be a positive number'),
    body('location').optional().isString().withMessage('Location must be a string'),
    body('serialNumber').optional().isString().withMessage('Serial number must be a string'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;
      const updateData = req.body;

      const asset = await AssetService.updateAsset(id, updateData, userId);
      if (!asset) {
        return apiResponse.notFound(res, 'Asset record not found');
      }

      return apiResponse.success(res, 'Asset record updated successfully', asset);
    } catch (error) {
      console.error('Error in updateAsset:', error);
      return apiResponse.error(res, 'Failed to update asset record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/asset/{id}:
 *   delete:
 *     summary: Delete asset record
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Asset record ID
 *     responses:
 *       200:
 *         description: Asset record deleted successfully
 *       404:
 *         description: Asset record not found
 */
const deleteAsset = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid asset ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const deleted = await AssetService.deleteAsset(id, userId);
      if (!deleted) {
        return apiResponse.notFound(res, 'Asset record not found');
      }

      return apiResponse.success(res, 'Asset record deleted successfully');
    } catch (error) {
      console.error('Error in deleteAsset:', error);
      return apiResponse.error(res, 'Failed to delete asset record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/asset/{id}/depreciation:
 *   get:
 *     summary: Calculate depreciation for an asset
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Asset record ID
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *         description: Year for depreciation calculation
 *     responses:
 *       200:
 *         description: Depreciation calculated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     annualDepreciation:
 *                       type: number
 *                     accumulatedDepreciation:
 *                       type: number
 *                     bookValue:
 *                       type: number
 *                     remainingLife:
 *                       type: number
 */
const calculateDepreciation = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid asset ID'),
    query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid year')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const { year } = req.query;
      const userId = req.user.id;

      const depreciation = await AssetService.calculateDepreciation(id, userId, year ? parseInt(year) : null);
      if (!depreciation) {
        return apiResponse.notFound(res, 'Asset record not found');
      }

      return apiResponse.success(res, 'Depreciation calculated successfully', depreciation);
    } catch (error) {
      console.error('Error in calculateDepreciation:', error);
      return apiResponse.error(res, 'Failed to calculate depreciation', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/asset/summary:
 *   get:
 *     summary: Get asset summary for authenticated user
 *     tags: [Asset]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Asset summary retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalValue:
 *                       type: number
 *                     totalPurchasePrice:
 *                       type: number
 *                     assetsByType:
 *                       type: object
 *                     count:
 *                       type: integer
 *                     activeCount:
 *                       type: integer
 */
const getAssetSummary = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  async (req, res) => {
    try {
      const userId = req.user.id;

      const summary = await AssetService.getAssetSummary(userId);
      return apiResponse.success(res, 'Asset summary retrieved successfully', summary);
    } catch (error) {
      console.error('Error in getAssetSummary:', error);
      return apiResponse.error(res, 'Failed to retrieve asset summary', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

module.exports = {
  getAllAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  calculateDepreciation,
  getAssetSummary
};