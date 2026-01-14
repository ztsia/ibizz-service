const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getOtherIncome,
  upsertOtherIncome,
} = require('../controllers/otherIncomeController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/other-income/{taxFilingId}:
 *   get:
 *     summary: Get other income for a tax filing
 *     tags: [Other Income]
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
 *         description: Other income retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 items:
 *                   type: array
 *                   items:
 *                     type: object
 *                 totals:
 *                   type: object
 *                   properties:
 *                     total_gross_other_income_received:
 *                       type: number
 *                     total_adjusted_income:
 *                       type: number
 *       404:
 *         description: Other income not found
 */
router.get('/:taxFilingId', getOtherIncome);

/**
 * @swagger
 * /api/other-income/{taxFilingId}:
 *   put:
 *     summary: Create or update other income for a tax filing
 *     tags: [Other Income]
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
 *                     description:
 *                       type: string
 *                     gross_other_income_received:
 *                       type: number
 *                     direct_expenses_table:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           expense_description:
 *                             type: string
 *                           expense_amount:
 *                             type: number
 *                     total_direct_expenses:
 *                       type: number
 *                     amount:
 *                       type: number
 *                     notesToAccountId:
 *                       type: string
 *               totals:
 *                 type: object
 *                 properties:
 *                   total_gross_other_income_received:
 *                     type: number
 *                   total_adjusted_income:
 *                     type: number
 *     responses:
 *       200:
 *         description: Other income saved successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Tax filing not found
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertOtherIncome);

module.exports = router;

