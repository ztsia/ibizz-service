const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createWorkflowStepDefinition,
  getWorkflowStepDefinitions,
  getWorkflowStepDefinition,
  updateWorkflowStepDefinition,
  deleteWorkflowStepDefinition,
  getWorkflowStepDefinitionsByWorkflow,
  reorderWorkflowStepDefinitions,
  getWorkflowStepDefinitionStatistics
} = require('../controllers/workflowStepDefinitionController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/workflow-step-definitions:
 *   get:
 *     summary: Get all workflow step definitions
 *     tags: [Workflow Step Definitions]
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
 *         name: workflowDefinitionId
 *         schema:
 *           type: string
 *         description: Filter by workflow definition
 *       - in: query
 *         name: stepType
 *         schema:
 *           type: string
 *         description: Filter by step type
 *     responses:
 *       200:
 *         description: Workflow step definitions retrieved successfully
 *   post:
 *     summary: Create a new workflow step definition
 *     tags: [Workflow Step Definitions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Workflow step definition created successfully
 */
router.route('/')
  .get(getWorkflowStepDefinitions)
  .post(authorize('admin'), createWorkflowStepDefinition);

// Statistics route
router.get('/statistics', authorize('admin'), getWorkflowStepDefinitionStatistics);

// Get step definitions by workflow
router.get('/workflow/:workflowId', getWorkflowStepDefinitionsByWorkflow);

// Reorder step definitions
router.post('/reorder', authorize('admin'), reorderWorkflowStepDefinitions);

/**
 * @swagger
 * /api/workflow-step-definitions/{id}:
 *   get:
 *     summary: Get a workflow step definition by ID
 *     tags: [Workflow Step Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow step definition ID
 *     responses:
 *       200:
 *         description: Workflow step definition retrieved successfully
 */
router.route('/:id')
  .get(getWorkflowStepDefinition)
  .put(authorize('admin'), updateWorkflowStepDefinition)
  .delete(authorize('admin'), deleteWorkflowStepDefinition);

module.exports = router;