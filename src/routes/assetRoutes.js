const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createAsset,
  getAssets,
  getAsset,
  updateAsset,
  deleteAsset,
  getAssetsByClient,
  getAssetsByType,
  calculateDepreciation,
  getAssetValuation,
  getAssetStatistics
} = require('../controllers/assetController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/assets:
 *   get:
 *     summary: Get all asset records
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page
 *       - in: query
 *         name: clientId
 *         schema:
 *           type: string
 *         description: Filter by client ID
 *       - in: query
 *         name: assetType
 *         schema:
 *           type: string
 *         description: Filter by asset type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by asset status
 *     responses:
 *       200:
 *         description: Asset records retrieved successfully
 *   post:
 *     summary: Create a new asset record
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Asset record created successfully
 */
router.route('/')
  .get(getAssets)
  .post(authorize('admin', 'tax_preparer'), createAsset);

// Statistics route
router.get('/statistics', getAssetStatistics);

// Get assets by client
router.get('/client/:clientId', getAssetsByClient);

// Get assets by type
router.get('/type/:assetType', getAssetsByType);

// Calculate depreciation
router.post('/calculate-depreciation', authorize('admin', 'tax_preparer'), calculateDepreciation);

/**
 * @swagger
 * /api/assets/{id}:
 *   get:
 *     summary: Get an asset record by ID
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Asset ID
 *     responses:
 *       200:
 *         description: Asset record retrieved successfully
 */
router.route('/:id')
  .get(getAsset)
  .put(authorize('admin', 'tax_preparer'), updateAsset)
  .delete(authorize('admin'), deleteAsset);

// Get asset valuation
router.get('/:id/valuation', getAssetValuation);

module.exports = router;