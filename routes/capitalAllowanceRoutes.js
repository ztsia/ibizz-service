const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getCapitalAllowance,
  upsertCapitalAllowance,
} = require('../controllers/capitalAllowanceController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/capital-allowance/{taxFilingId}:
 *   get:
 *     summary: Get capital allowance for a tax filing
 *     tags: [Capital Allowance]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Capital allowance retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 assets:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       description:
 *                         type: string
 *                       assetType:
 *                         type: string
 *                       yearAcquired:
 *                         type: number
 *                       dateAcquired:
 *                         type: string
 *                       cost:
 *                         type: number
 *                       allowanceRate:
 *                         type: number
 *                       allowanceAmount:
 *                         type: number
 *                       writtenDownValue:
 *                         type: number
 *                       remarks:
 *                         type: string
 *                 totals:
 *                   type: object
 *                   properties:
 *                     totalCost:
 *                       type: number
 *                     totalAllowance:
 *                       type: number
 *                     totalWDV:
 *                       type: number
 *                     totalAssets:
 *                       type: number
 *       404:
 *         description: Capital allowance not found
 */
router.get('/:taxFilingId', getCapitalAllowance);

/**
 * @swagger
 * /api/capital-allowance/{taxFilingId}:
 *   put:
 *     summary: Create or update capital allowance for a tax filing
 *     tags: [Capital Allowance]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - assets
 *             properties:
 *               assets:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     description:
 *                       type: string
 *                     assetType:
 *                       type: string
 *                     yearAcquired:
 *                       type: number
 *                     dateAcquired:
 *                       type: string
 *                     cost:
 *                       type: number
 *                     allowanceRate:
 *                       type: number
 *                     allowanceAmount:
 *                       type: number
 *                     writtenDownValue:
 *                       type: number
 *                     remarks:
 *                       type: string
 *               totals:
 *                 type: object
 *                 properties:
 *                   totalCost:
 *                     type: number
 *                   totalAllowance:
 *                     type: number
 *                   totalWDV:
 *                     type: number
 *                   totalAssets:
 *                     type: number
 *     responses:
 *       200:
 *         description: Capital allowance saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertCapitalAllowance);

module.exports = router;

