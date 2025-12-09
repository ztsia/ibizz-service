const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createIncome,
  getIncomes,
  getIncome,
  updateIncome,
  deleteIncome,
  getIncomesByClient,
  getIncomesByType,
  getIncomesByYear,
  calculateTotalIncome,
  getIncomeStatistics
} = require('../controllers/incomeController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/incomes:
 *   get:
 *     summary: Get all income records
 *     tags: [Income]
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
 *         name: incomeType
 *         schema:
 *           type: string
 *         description: Filter by income type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *     responses:
 *       200:
 *         description: Income records retrieved successfully
 *   post:
 *     summary: Create a new income record
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Income record created successfully
 */
router.route('/')
  .get(getIncomes)
  .post(authorize('admin', 'tax_preparer'), createIncome);

// Statistics route
router.get('/statistics', getIncomeStatistics);

// Get income by client
router.get('/client/:clientId', getIncomesByClient);

// Get income by type
router.get('/type/:incomeType', getIncomesByType);

// Get income by year
router.get('/year/:taxYear', getIncomesByYear);

// Calculate total income
router.post('/calculate-total', authorize('admin', 'tax_preparer'), calculateTotalIncome);

/**
 * @swagger
 * /api/incomes/{id}:
 *   get:
 *     summary: Get an income record by ID
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Income ID
 *     responses:
 *       200:
 *         description: Income record retrieved successfully
 */
router.route('/:id')
  .get(getIncome)
  .put(authorize('admin', 'tax_preparer'), updateIncome)
  .delete(authorize('admin'), deleteIncome);

module.exports = router;