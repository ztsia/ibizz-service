const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createAiStepAssistance,
  getAiStepAssistances,
  getAiStepAssistance,
  updateAiStepAssistance,
  deleteAiStepAssistance,
  getAssistanceByStep,
  requestStepAssistance,
  getAiStepAssistanceStatistics
} = require('../controllers/aiStepAssistanceController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/ai-step-assistances:
 *   get:
 *     summary: Get all AI step assistances
 *     tags: [AI Step Assistance]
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
 *         name: assistanceType
 *         schema:
 *           type: string
 *         description: Filter by assistance type
 *       - in: query
 *         name: stepExecutionId
 *         schema:
 *           type: string
 *         description: Filter by step execution
 *     responses:
 *       200:
 *         description: AI step assistances retrieved successfully
 *   post:
 *     summary: Create a new AI step assistance
 *     tags: [AI Step Assistance]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: AI step assistance created successfully
 */
router.route('/')
  .get(getAiStepAssistances)
  .post(authorize('admin', 'tax_preparer'), createAiStepAssistance);

// Statistics route
router.get('/statistics', getAiStepAssistanceStatistics);

// Request assistance for a step
router.post('/request', authorize('admin', 'tax_preparer'), requestStepAssistance);

// Get assistance by step
router.get('/step/:stepId', getAssistanceByStep);

/**
 * @swagger
 * /api/ai-step-assistances/{id}:
 *   get:
 *     summary: Get an AI step assistance by ID
 *     tags: [AI Step Assistance]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI step assistance ID
 *     responses:
 *       200:
 *         description: AI step assistance retrieved successfully
 */
router.route('/:id')
  .get(getAiStepAssistance)
  .put(authorize('admin', 'tax_preparer'), updateAiStepAssistance)
  .delete(authorize('admin'), deleteAiStepAssistance);

module.exports = router;