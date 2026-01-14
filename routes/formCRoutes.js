const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createFormC,
  getFormCs,
  getFormC,
  updateFormC,
  deleteFormC,
  getFormCsByCompany,
  getFormCsByYear,
  validateFormC,
  submitFormC,
  getFormCStatistics,
  saveFormCMappingData,
  getFormCByTaxFilingId,
  generateFormCPdf
} = require('../controllers/formCController');
const { body, validationResult } = require('express-validator');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/form-c:
 *   get:
 *     summary: Get all Form C records
 *     tags: [Form C]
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
 *         name: companyId
 *         schema:
 *           type: string
 *         description: Filter by company ID
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by status
 *     responses:
 *       200:
 *         description: Form C records retrieved successfully
 *   post:
 *     summary: Create a new Form C record
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Form C record created successfully
 */
router.route('/')
  .get(getFormCs)
  .post(authorize('admin', 'tax_preparer'), createFormC);

// Statistics route
router.get('/statistics', getFormCStatistics);

// Get Form C by company
router.get('/company/:companyId', getFormCsByCompany);

// Get Form C by year
router.get('/year/:taxYear', getFormCsByYear);

// Validate Form C
router.post('/validate', authorize('admin', 'tax_preparer'), validateFormC);

// Save Form C mapping data from workflow
router.post('/mapping/save', authorize('admin', 'tax_preparer'), saveFormCMappingData);

// Get Form C by tax filing ID
router.get('/tax-filing/:taxFilingId', getFormCByTaxFilingId);

// Generate Form C PDF
router.post(
  '/pdf/generate',
  authorize('admin', 'tax_preparer'),
  [
    body('taxFilingId')
      .notEmpty()
      .withMessage('Tax filing ID is required'),
  ],
  generateFormCPdf
);

/**
 * @swagger
 * /api/form-c/{id}:
 *   get:
 *     summary: Get a Form C record by ID
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     responses:
 *       200:
 *         description: Form C record retrieved successfully
 */
router.route('/:id')
  .get(getFormC)
  .put(authorize('admin', 'tax_preparer'), updateFormC)
  .delete(authorize('admin'), deleteFormC);

// Submit Form C
router.post('/:id/submit', authorize('admin', 'tax_preparer'), submitFormC);

module.exports = router;