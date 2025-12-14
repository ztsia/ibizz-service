const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getDividendIncome,
  upsertDividendIncome,
} = require('../controllers/dividendIncomeController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/dividend-income/{taxFilingId}:
 *   get:
 *     summary: Get dividend income for a tax filing
 *     tags: [Dividend Income]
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
 *         description: Dividend income retrieved successfully
 *       404:
 *         description: Dividend income not found
 */
router.get('/:taxFilingId', getDividendIncome);

/**
 * @swagger
 * /api/dividend-income/{taxFilingId}:
 *   put:
 *     summary: Create or update dividend income for a tax filing
 *     tags: [Dividend Income]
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
 *                     nameOfCorporation:
 *                       type: string
 *                     warrantNo:
 *                       type: string
 *                     date:
 *                       type: string
 *                     yearEndDate:
 *                       type: string
 *                     gross:
 *                       type: number
 *                     taxRate:
 *                       type: number
 *                     taxAtSource:
 *                       type: number
 *                     net:
 *                       type: number
 *                     regrössRate:
 *                       type: number
 *                     singleTierDividend:
 *                       type: boolean
 *                     reitTaxable:
 *                       type: boolean
 *     responses:
 *       200:
 *         description: Dividend income saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertDividendIncome);

module.exports = router;

