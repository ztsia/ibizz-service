const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
    getAdjustmentClaim,
    saveAdjustmentClaim,
    deleteAdjustmentClaim,
    getHistory,
    getVersion,
    restoreVersion,
} = require('../controllers/adjustmentClaimController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/adjustment-claims/{taxFilingId}/history:
 *   get:
 *     summary: Get adjustment claim history for a tax filing
 *     tags: [Adjustment Claims]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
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
 *     responses:
 *       200:
 *         description: Adjustment claim history retrieved successfully
 */
router.get('/:taxFilingId/history', getHistory);

/**
 * @swagger
 * /api/adjustment-claims/{taxFilingId}/history/{version}:
 *   get:
 *     summary: Get a specific version of an adjustment claim
 *     tags: [Adjustment Claims]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *       - in: path
 *         name: version
 *         required: true
 *         schema:
 *           type: integer
 *         description: Version number
 *     responses:
 *       200:
 *         description: Version retrieved successfully
 *       404:
 *         description: Version not found
 */
router.get('/:taxFilingId/history/:version', getVersion);

/**
 * @swagger
 * /api/adjustment-claims/{taxFilingId}/history/{version}/restore:
 *   post:
 *     summary: Restore adjustment claim from a specific version
 *     tags: [Adjustment Claims]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *       - in: path
 *         name: version
 *         required: true
 *         schema:
 *           type: integer
 *         description: Version number to restore from
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               changeDescription:
 *                 type: string
 *                 description: Optional description for the restore operation
 *     responses:
 *       200:
 *         description: Adjustment claim restored successfully
 *       404:
 *         description: Version not found
 */
router.post('/:taxFilingId/history/:version/restore', authorize('admin', 'tax_preparer'), restoreVersion);

/**
 * @swagger
 * /api/adjustment-claims/{taxFilingId}:
 *   get:
 *     summary: Get adjustment claims for a tax filing
 *     tags: [Adjustment Claims]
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
 *         description: Adjustment claims retrieved successfully
 *       404:
 *         description: Adjustment claims not found
 */
router.get('/:taxFilingId', getAdjustmentClaim);

/**
 * @swagger
 * /api/adjustment-claims/{taxFilingId}:
 *   put:
 *     summary: Create or update adjustment claims for a tax filing
 *     tags: [Adjustment Claims]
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
 *             properties:
 *               surplusRecoveredExpenditure:
 *                 type: number
 *               miningAllowance:
 *                 type: number
 *               surplusResidualExpenditure:
 *                 type: number
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     type:
 *                       type: string
 *                       enum: [disallowable_loss, non_taxable_gain, chargeable_gain_not_in_pnl, allowable_expenses_not_in_pnl, disallowable_expenses, claim_on_deduction]
 *                     typeOfTaxExempt:
 *                       type: string
 *                     claimType:
 *                       type: string
 *                     claimCode:
 *                       type: string
 *                     description:
 *                       type: string
 *                     amount:
 *                       type: number
 *     responses:
 *       200:
 *         description: Adjustment claims saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), saveAdjustmentClaim);

/**
 * @swagger
 * /api/adjustment-claims/{taxFilingId}:
 *   delete:
 *     summary: Delete adjustment claims for a tax filing
 *     tags: [Adjustment Claims]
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
 *         description: Adjustment claims deleted successfully
 *       404:
 *         description: Adjustment claims not found
 */
router.delete('/:taxFilingId', authorize('admin', 'tax_preparer'), deleteAdjustmentClaim);

module.exports = router;
