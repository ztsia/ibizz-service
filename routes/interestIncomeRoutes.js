const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getInterestIncome,
  upsertInterestIncome,
} = require('../controllers/interestIncomeController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/interest-income/{taxFilingId}:
 *   get:
 *     summary: Get interest income for a tax filing
 *     tags: [Interest Income]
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
 *         description: Interest income retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 items:
 *                   type: array
 *                   items:
 *                     type: object
 *                 interestIncurredNotRelated:
 *                   type: number
 *                 totalGrossInterest:
 *                   type: number
 *                 totals:
 *                   type: object
 *                   properties:
 *                     totalAmount:
 *                       type: number
 *       404:
 *         description: Interest income not found
 */
router.get('/:taxFilingId', getInterestIncome);

/**
 * @swagger
 * /api/interest-income/{taxFilingId}:
 *   put:
 *     summary: Create or update interest income for a tax filing
 *     tags: [Interest Income]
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
 *               - items
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     assetDescription:
 *                       type: string
 *                     description:
 *                       type: string
 *                     amount:
 *                       type: number
 *                     deemedInterest:
 *                       type: boolean
 *                     taxExempt:
 *                       type: boolean
 *                     chargeableIncome:
 *                       type: boolean
 *                     year:
 *                       type: number
 *                     month:
 *                       type: string
 *                     loanAdvanceBalance:
 *                       type: number
 *                     alrPercentage:
 *                       type: number
 *               interestIncurredNotRelated:
 *                 type: number
 *               totalGrossInterest:
 *                 type: number
 *               totals:
 *                 type: object
 *                 properties:
 *                   totalAmount:
 *                     type: number
 *     responses:
 *       200:
 *         description: Interest income saved successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Tax filing not found
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertInterestIncome);

module.exports = router;




