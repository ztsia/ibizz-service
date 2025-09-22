const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createTaxRules,
  getTaxRules,
  getTaxRule,
  updateTaxRules,
  deleteTaxRules,
  getTaxRulesByType,
  getTaxRulesByYear,
  applyTaxRules,
  validateTaxRules,
  getTaxRulesStatistics
} = require('../controllers/taxRulesController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/tax-rules:
 *   get:
 *     summary: Get all tax rules
 *     tags: [Tax Rules]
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
 *         name: ruleType
 *         schema:
 *           type: string
 *         description: Filter by rule type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: Tax rules retrieved successfully
 *   post:
 *     summary: Create new tax rules
 *     tags: [Tax Rules]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Tax rules created successfully
 */
router.route('/')
  .get(getTaxRules)
  .post(authorize('admin'), createTaxRules);

// Statistics route
router.get('/statistics', getTaxRulesStatistics);

// Get rules by type
router.get('/type/:ruleType', getTaxRulesByType);

// Get rules by year
router.get('/year/:taxYear', getTaxRulesByYear);

// Apply tax rules
router.post('/apply', authorize('admin', 'tax_preparer'), applyTaxRules);

// Validate tax rules
router.post('/validate', authorize('admin'), validateTaxRules);

/**
 * @swagger
 * /api/tax-rules/{id}:
 *   get:
 *     summary: Get tax rules by ID
 *     tags: [Tax Rules]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax rules ID
 *     responses:
 *       200:
 *         description: Tax rules retrieved successfully
 */
router.route('/:id')
  .get(getTaxRule)
  .put(authorize('admin'), updateTaxRules)
  .delete(authorize('admin'), deleteTaxRules);

module.exports = router;