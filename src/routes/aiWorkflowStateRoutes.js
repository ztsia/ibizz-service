const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createAiWorkflowState,
  getAiWorkflowStates,
  getAiWorkflowState,
  updateAiWorkflowState,
  deleteAiWorkflowState,
  getAiWorkflowStatesByInstance,
  updateWorkflowStateWithAI,
  getAiWorkflowStateStatistics
} = require('../controllers/aiWorkflowStateController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/ai-workflow-states:
 *   get:
 *     summary: Get all AI workflow states
 *     tags: [AI Workflow States]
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
 *         name: workflowInstanceId
 *         schema:
 *           type: string
 *         description: Filter by workflow instance
 *       - in: query
 *         name: aiProcessingStatus
 *         schema:
 *           type: string
 *         description: Filter by AI processing status
 *     responses:
 *       200:
 *         description: AI workflow states retrieved successfully
 *   post:
 *     summary: Create a new AI workflow state
 *     tags: [AI Workflow States]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: AI workflow state created successfully
 */
router.route('/')
  .get(getAiWorkflowStates)
  .post(authorize('admin', 'tax_preparer'), createAiWorkflowState);

// Statistics route
router.get('/statistics', getAiWorkflowStateStatistics);

// Get states by workflow instance
router.get('/instance/:instanceId', getAiWorkflowStatesByInstance);

// Update workflow state with AI
router.post('/update-with-ai', authorize('admin', 'tax_preparer'), updateWorkflowStateWithAI);

/**
 * @swagger
 * /api/ai-workflow-states/{id}:
 *   get:
 *     summary: Get an AI workflow state by ID
 *     tags: [AI Workflow States]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI workflow state ID
 *     responses:
 *       200:
 *         description: AI workflow state retrieved successfully
 */
router.route('/:id')
  .get(getAiWorkflowState)
  .put(authorize('admin', 'tax_preparer'), updateAiWorkflowState)
  .delete(authorize('admin'), deleteAiWorkflowState);

module.exports = router;