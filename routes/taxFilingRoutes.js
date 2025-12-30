const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createTaxFiling,
  getTaxFilings,
  getTaxFiling,
  updateTaxFiling,
  deleteTaxFiling,
  calculateTaxLiability,
  submitTaxFiling,
  getTaxFilingStatistics,
  getTaxFilingsByClient,
  getTaxFilingProgress,
  getFinancialPeriodEnds
} = require('../controllers/taxFilingController');

/**
 * @swagger
 * components:
 *   schemas:
 *     TaxFiling:
 *       type: object
 *       required:
 *         - clientId
 *         - taxYear
 *         - filingType
 *       properties:
 *         clientId:
 *           type: string
 *           description: Client ID
 *         taxYear:
 *           type: number
 *           description: Tax year
 *         filingType:
 *           type: string
 *           enum: [corporate, individual, partnership]
 *           description: Type of tax filing
 */

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/tax-filings:
 *   get:
 *     summary: Get all tax filings
 *     tags: [Tax Filings]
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
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *       - in: query
 *         name: filingType
 *         schema:
 *           type: string
 *         description: Filter by filing type
 *       - in: query
 *         name: filingStatus
 *         schema:
 *           type: string
 *         description: Filter by filing status
 *     responses:
 *       200:
 *         description: Tax filings retrieved successfully
 *   post:
 *     summary: Create a new tax filing
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TaxFiling'
 *     responses:
 *       201:
 *         description: Tax filing created successfully
 */
router.route('/')
  .get(getTaxFilings)
  .post(authorize('admin', 'tax_preparer'), createTaxFiling);

/**
 * @swagger
 * /api/tax-filings/statistics:
 *   get:
 *     summary: Get tax filing statistics
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
router.get('/statistics', getTaxFilingStatistics);

/**
 * @swagger
 * /api/tax-filings/financial-period-ends:
 *   get:
 *     summary: Get available financial period end dates
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Financial period ends retrieved successfully
 */
router.get('/financial-period-ends', getFinancialPeriodEnds);

/**
 * @swagger
 * /api/tax-filings/client/{clientId}:
 *   get:
 *     summary: Get tax filings by client
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: Client ID
 *     responses:
 *       200:
 *         description: Client tax filings retrieved successfully
 */
router.get('/client/:clientId', getTaxFilingsByClient);

/**
 * @swagger
 * /api/tax-filings/{id}:
 *   get:
 *     summary: Get a tax filing by ID
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Tax filing retrieved successfully
 *   put:
 *     summary: Update a tax filing
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TaxFiling'
 *     responses:
 *       200:
 *         description: Tax filing updated successfully
 *   delete:
 *     summary: Delete a tax filing
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Tax filing deleted successfully
 */
router.route('/:id')
  .get(getTaxFiling)
  .put(authorize('admin', 'tax_preparer'), updateTaxFiling)
  .delete(authorize('admin'), deleteTaxFiling);

/**
 * @swagger
 * /api/tax-filings/{id}/calculate:
 *   post:
 *     summary: Calculate tax liability
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Tax liability calculated successfully
 */
router.post('/:id/calculate', authorize('admin', 'tax_preparer'), calculateTaxLiability);

/**
 * @swagger
 * /api/tax-filings/{id}/submit:
 *   post:
 *     summary: Submit tax filing
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Tax filing submitted successfully
 */
router.post('/:id/submit', authorize('admin', 'tax_preparer'), submitTaxFiling);

/**
 * @swagger
 * /api/tax-filings/{id}/progress:
 *   get:
 *     summary: Get tax filing progress
 *     tags: [Tax Filings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Progress retrieved successfully
 */
router.get('/:id/progress', getTaxFilingProgress);

module.exports = router;