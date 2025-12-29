const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
    getAdjustmentClaim,
    saveAdjustmentClaim,
    deleteAdjustmentClaim,
} = require('../controllers/adjustmentClaimController');

// Apply authentication to all routes
router.use(protect);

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
