const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getInterestRestriction,
  upsertInterestRestriction,
  deleteInterestRestriction,
} = require('../controllers/interestRestrictionController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/interest-restriction/{taxFilingId}:
 *   get:
 *     summary: Get interest restriction for a tax filing
 *     tags: [Interest Restriction]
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
 *         description: Interest restriction retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 entries:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       type:
 *                         type: string
 *                       subType:
 *                         type: string
 *                       assetDescription:
 *                         type: string
 *                       description:
 *                         type: string
 *                       amount:
 *                         type: number
 *                       monthlyAmounts:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             month:
 *                               type: string
 *                             amount:
 *                               type: number
 *                       entryType:
 *                         type: string
 *                         enum: [Interest Expense, Monthly Interest, Yearly Interest]
 *                       dateAdded:
 *                         type: string
 *                         format: date-time
 *                 computeMonthlyInterestRestriction:
 *                   type: boolean
 *                 interestLossSetOff:
 *                   type: boolean
 *                 selectedActivityType:
 *                   type: string
 *                   enum: [monthly, yearly, '']
 *                 totals:
 *                   type: object
 *                   properties:
 *                     totalGrossExpenses:
 *                       type: number
 *                     totalInvestments:
 *                       type: number
 *                     interestDisallowed:
 *                       type: number
 *                     totalInterestAllowable:
 *                       type: number
 *       404:
 *         description: Interest restriction not found
 */
router.get('/:taxFilingId', getInterestRestriction);

/**
 * @swagger
 * /api/interest-restriction/{taxFilingId}:
 *   put:
 *     summary: Create or update interest restriction for a tax filing
 *     tags: [Interest Restriction]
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
 *               - entries
 *             properties:
 *               entries:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     type:
 *                       type: string
 *                     subType:
 *                       type: string
 *                     assetDescription:
 *                       type: string
 *                     description:
 *                       type: string
 *                     amount:
 *                       type: number
 *                     monthlyAmounts:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           month:
 *                             type: string
 *                           amount:
 *                             type: number
 *                     entryType:
 *                       type: string
 *                       enum: [Interest Expense, Monthly Interest, Yearly Interest]
 *               computeMonthlyInterestRestriction:
 *                 type: boolean
 *               interestLossSetOff:
 *                 type: boolean
 *               selectedActivityType:
 *                 type: string
 *                 enum: [monthly, yearly, '']
 *               totals:
 *                 type: object
 *                 properties:
 *                   totalGrossExpenses:
 *                     type: number
 *                   totalInvestments:
 *                     type: number
 *                   interestDisallowed:
 *                     type: number
 *                   totalInterestAllowable:
 *                     type: number
 *     responses:
 *       200:
 *         description: Interest restriction saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertInterestRestriction);

/**
 * @swagger
 * /api/interest-restriction/{taxFilingId}:
 *   delete:
 *     summary: Delete interest restriction for a tax filing
 *     tags: [Interest Restriction]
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
 *         description: Interest restriction deleted successfully
 *       404:
 *         description: Interest restriction not found
 */
router.delete('/:taxFilingId', authorize('admin', 'tax_preparer'), deleteInterestRestriction);

module.exports = router;

