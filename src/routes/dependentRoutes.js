const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createDependent,
  getDependents,
  getDependent,
  updateDependent,
  deleteDependent,
  getDependentsByClient,
  getDependentsByType,
  validateDependentEligibility,
  calculateDependentRelief,
  getDependentStatistics
} = require('../controllers/dependentController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/dependents:
 *   get:
 *     summary: Get all dependent records
 *     tags: [Dependents]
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
 *         name: dependentType
 *         schema:
 *           type: string
 *         description: Filter by dependent type
 *       - in: query
 *         name: isEligible
 *         schema:
 *           type: boolean
 *         description: Filter by eligibility status
 *     responses:
 *       200:
 *         description: Dependent records retrieved successfully
 *   post:
 *     summary: Create a new dependent record
 *     tags: [Dependents]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Dependent record created successfully
 */
router.route('/')
  .get(getDependents)
  .post(authorize('admin', 'tax_preparer'), createDependent);

// Statistics route
router.get('/statistics', getDependentStatistics);

// Get dependents by client
router.get('/client/:clientId', getDependentsByClient);

// Get dependents by type
router.get('/type/:dependentType', getDependentsByType);

// Validate dependent eligibility
router.post('/validate-eligibility', authorize('admin', 'tax_preparer'), validateDependentEligibility);

// Calculate dependent relief
router.post('/calculate-relief', authorize('admin', 'tax_preparer'), calculateDependentRelief);

/**
 * @swagger
 * /api/dependents/{id}:
 *   get:
 *     summary: Get a dependent record by ID
 *     tags: [Dependents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Dependent ID
 *     responses:
 *       200:
 *         description: Dependent record retrieved successfully
 */
router.route('/:id')
  .get(getDependent)
  .put(authorize('admin', 'tax_preparer'), updateDependent)
  .delete(authorize('admin'), deleteDependent);

module.exports = router;