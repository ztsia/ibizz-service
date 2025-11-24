const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createTaxForm,
  getTaxForms,
  getTaxForm,
  updateTaxForm,
  deleteTaxForm,
  getTaxFormsByType,
  getTaxFormsByYear,
  validateTaxForm,
  getTaxFormStatistics
} = require('../controllers/taxFormController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/tax-forms:
 *   get:
 *     summary: Get all tax forms
 *     tags: [Tax Forms]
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
 *         name: formType
 *         schema:
 *           type: string
 *         description: Filter by form type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *     responses:
 *       200:
 *         description: Tax forms retrieved successfully
 *   post:
 *     summary: Create a new tax form
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Tax form created successfully
 */
router.route('/')
  .get(getTaxForms)
  .post(authorize('admin', 'tax_preparer'), createTaxForm);

// Statistics route
router.get('/statistics', getTaxFormStatistics);

// Get forms by type
router.get('/type/:formType', getTaxFormsByType);

// Get forms by year
router.get('/year/:taxYear', getTaxFormsByYear);

// Validate tax form
router.post('/validate', authorize('admin', 'tax_preparer'), validateTaxForm);

/**
 * @swagger
 * /api/tax-forms/{id}:
 *   get:
 *     summary: Get a tax form by ID
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     responses:
 *       200:
 *         description: Tax form retrieved successfully
 */
router.route('/:id')
  .get(getTaxForm)
  .put(authorize('admin', 'tax_preparer'), updateTaxForm)
  .delete(authorize('admin'), deleteTaxForm);

module.exports = router;