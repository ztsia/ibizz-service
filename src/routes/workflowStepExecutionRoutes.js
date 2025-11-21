const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createWorkflowStepExecution,
  getWorkflowStepExecutions,
  getWorkflowStepExecution,
  updateWorkflowStepExecution,
  deleteWorkflowStepExecution,
  completeWorkflowStepExecution,
  retryWorkflowStepExecution,
  getWorkflowStepExecutionsByInstance,
  getWorkflowStepExecutionStatistics
} = require('../controllers/workflowStepExecutionController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/workflow-step-executions:
 *   get:
 *     summary: Get all workflow step executions
 *     tags: [Workflow Step Executions]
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
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by execution status
 *       - in: query
 *         name: workflowInstanceId
 *         schema:
 *           type: string
 *         description: Filter by workflow instance
 *     responses:
 *       200:
 *         description: Workflow step executions retrieved successfully
 *   post:
 *     summary: Create a new workflow step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Workflow step execution created successfully
 */
router.route('/')
  .get(getWorkflowStepExecutions)
  .post(authorize('admin', 'tax_preparer'), createWorkflowStepExecution);

// Statistics route
router.get('/statistics', getWorkflowStepExecutionStatistics);

// Get executions by workflow instance
router.get('/instance/:instanceId', getWorkflowStepExecutionsByInstance);

/**
 * @swagger
 * /api/workflow-step-executions/{id}:
 *   get:
 *     summary: Get a workflow step execution by ID
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow step execution ID
 *     responses:
 *       200:
 *         description: Workflow step execution retrieved successfully
 */
router.route('/:id')
  .get(getWorkflowStepExecution)
  .put(authorize('admin', 'tax_preparer'), updateWorkflowStepExecution)
  .delete(authorize('admin'), deleteWorkflowStepExecution);

// Step execution control routes
router.post('/:id/complete', authorize('admin', 'tax_preparer'), completeWorkflowStepExecution);
router.post('/:id/retry', authorize('admin', 'tax_preparer'), retryWorkflowStepExecution);

module.exports = router;