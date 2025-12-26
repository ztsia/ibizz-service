const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getApprovedDonationZakatSecOther,
  upsertApprovedDonationZakatSecOther,
} = require('../controllers/approvedDonationZakatSecOtherController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/approved-donation-zakat-sec-other/{taxFilingId}:
 *   get:
 *     summary: Get approved donation/zakat/sec other for a tax filing
 *     tags: [Approved Donation Zakat Sec Other]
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
 *         description: Data retrieved successfully
 */
router.get('/:taxFilingId', getApprovedDonationZakatSecOther);

/**
 * @swagger
 * /api/approved-donation-zakat-sec-other/{taxFilingId}:
 *   put:
 *     summary: Create or update approved donation/zakat/sec other for a tax filing
 *     tags: [Approved Donation Zakat Sec Other]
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
 *               donations:
 *                 type: object
 *               expenses:
 *                 type: object
 *               zakatPaid:
 *                 type: number
 *               foreignFund60G:
 *                 type: number
 *               totals:
 *                 type: object
 *     responses:
 *       200:
 *         description: Data saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertApprovedDonationZakatSecOther);

module.exports = router;

