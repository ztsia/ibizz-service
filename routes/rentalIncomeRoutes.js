const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getRentalIncome,
  upsertRentalIncome,
} = require('../controllers/rentalIncomeController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/rental-income/{taxFilingId}:
 *   get:
 *     summary: Get rental income for a tax filing
 *     tags: [Rental Income]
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
 *         description: Rental income retrieved successfully
 *       404:
 *         description: Rental income not found
 */
router.get('/:taxFilingId', getRentalIncome);

/**
 * @swagger
 * /api/rental-income/{taxFilingId}:
 *   put:
 *     summary: Create or update rental income for a tax filing
 *     tags: [Rental Income]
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
 *                     type:
 *                       type: string
 *                     date:
 *                       type: string
 *                     descriptionOfProperty:
 *                       type: string
 *                     address1:
 *                       type: string
 *                     address2:
 *                       type: string
 *                     postcode:
 *                       type: string
 *                     townCity:
 *                       type: string
 *                     state:
 *                       type: string
 *                     grossRent:
 *                       type: number
 *                     netRent:
 *                       type: number
 *                     assessment:
 *                       type: number
 *                     quitRent:
 *                       type: number
 *                     insurance:
 *                       type: number
 *                     bankInterest:
 *                       type: number
 *                     repairs:
 *                       type: number
 *                     managementFees:
 *                       type: number
 *                     misc:
 *                       type: number
 *                     renewalOfTenancy:
 *                       type: number
 *                     advanceRentalReceived:
 *                       type: number
 *                     rentalDeductionIncentive:
 *                       type: number
 *                     otherFields:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           description:
 *                             type: string
 *                           amount:
 *                             type: number
 *                     under4a:
 *                       type: boolean
 *                     iba:
 *                       type: boolean
 *               summaryData:
 *                 type: object
 *                 properties:
 *                   partnershipRental:
 *                     type: number
 *                   interestIncurred:
 *                     type: number
 *                   claimCABF:
 *                     type: number
 *                   setOffRentalLoss:
 *                     type: boolean
 *                   setOffCategory:
 *                     type: boolean
 *               totals:
 *                 type: object
 *                 properties:
 *                   totalGrossRent:
 *                     type: number
 *                   totalNetRent:
 *                     type: number
 *     responses:
 *       200:
 *         description: Rental income saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertRentalIncome);

module.exports = router;

