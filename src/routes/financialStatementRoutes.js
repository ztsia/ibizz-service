const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createFinancialStatement,
  getFinancialStatements,
  getFinancialStatement,
  updateFinancialStatement,
  deleteFinancialStatement,
  getFinancialStatementsByCompany,
  getFinancialStatementsByYear,
  getFinancialStatementsByType,
  validateFinancialStatement,
  generateFinancialReport,
  getFinancialStatementStatistics
} = require('../controllers/financialStatementController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/financial-statements:
 *   get:
 *     summary: Get all financial statement records
 *     tags: [Financial Statements]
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
 *         name: statementType
 *         schema:
 *           type: string
 *         description: Filter by statement type
 *       - in: query
 *         name: financialYear
 *         schema:
 *           type: integer
 *         description: Filter by financial year
 *     responses:
 *       200:
 *         description: Financial statement records retrieved successfully
 *   post:
 *     summary: Create a new financial statement record
 *     tags: [Financial Statements]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Financial statement record created successfully
 */
router.route('/')
  .get(getFinancialStatements)
  .post(authorize('admin', 'tax_preparer'), createFinancialStatement);

// Statistics route
router.get('/statistics', getFinancialStatementStatistics);

// Get financial statements by company
router.get('/company/:companyId', getFinancialStatementsByCompany);

// Get financial statements by year
router.get('/year/:financialYear', getFinancialStatementsByYear);

// Get financial statements by type
router.get('/type/:statementType', getFinancialStatementsByType);

// Validate financial statement
router.post('/validate', authorize('admin', 'tax_preparer'), validateFinancialStatement);

// Generate financial report
router.post('/generate-report', authorize('admin', 'tax_preparer'), generateFinancialReport);

/**
 * @swagger
 * /api/financial-statements/{id}:
 *   get:
 *     summary: Get a financial statement record by ID
 *     tags: [Financial Statements]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Financial statement ID
 *     responses:
 *       200:
 *         description: Financial statement record retrieved successfully
 */
router.route('/:id')
  .get(getFinancialStatement)
  .put(authorize('admin', 'tax_preparer'), updateFinancialStatement)
  .delete(authorize('admin'), deleteFinancialStatement);

module.exports = router;