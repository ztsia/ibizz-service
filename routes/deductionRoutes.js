const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createDeduction,
  getDeductions,
  getDeduction,
  updateDeduction,
  deleteDeduction,
  getDeductionsByClient,
  getDeductionsByType,
  getDeductionsByYear,
  calculateTotalDeductions,
  validateDeduction,
  getDeductionStatistics
} = require('../controllers/deductionController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/deductions:
 *   get:
 *     summary: Get all deduction records
 *     tags: [Deductions]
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
 *         name: deductionType
 *         schema:
 *           type: string
 *         description: Filter by deduction type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *     responses:
 *       200:
 *         description: Deduction records retrieved successfully
 *   post:
 *     summary: Create a new deduction record
 *     tags: [Deductions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Deduction record created successfully
 */
router.route('/')
  .get(getDeductions)
  .post(authorize('admin', 'tax_preparer'), createDeduction);

// Statistics route
router.get('/statistics', getDeductionStatistics);

// Get deductions by client
router.get('/client/:clientId', getDeductionsByClient);

// Get deductions by type
router.get('/type/:deductionType', getDeductionsByType);

// Get deductions by year
router.get('/year/:taxYear', getDeductionsByYear);

// Calculate total deductions
router.post('/calculate-total', authorize('admin', 'tax_preparer'), calculateTotalDeductions);

// Validate deduction
router.post('/validate', authorize('admin', 'tax_preparer'), validateDeduction);

/**
 * @swagger
 * /api/deductions/{id}:
 *   get:
 *     summary: Get a deduction record by ID
 *     tags: [Deductions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Deduction ID
 *     responses:
 *       200:
 *         description: Deduction record retrieved successfully
 */
router.route('/:id')
  .get(getDeduction)
  .put(authorize('admin', 'tax_preparer'), updateDeduction)
  .delete(authorize('admin'), deleteDeduction);

module.exports = router;