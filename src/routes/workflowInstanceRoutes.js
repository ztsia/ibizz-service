const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createWorkflowInstance,
  getWorkflowInstances,
  getWorkflowInstance,
  updateWorkflowInstance,
  deleteWorkflowInstance,
  advanceWorkflow,
  pauseWorkflow,
  resumeWorkflow,
  cancelWorkflow,
  getWorkflowProgress,
  getWorkflowInstanceStatistics
} = require('../controllers/workflowInstanceController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/workflow-instances:
 *   get:
 *     summary: Get all workflow instances
 *     tags: [Workflow Instances]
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
 *         description: Filter by status
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *         description: Filter by entity type
 *     responses:
 *       200:
 *         description: Workflow instances retrieved successfully
 *   post:
 *     summary: Create a new workflow instance
 *     tags: [Workflow Instances]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Workflow instance created successfully
 */
router.route('/')
  .get(getWorkflowInstances)
  .post(authorize('admin', 'tax_preparer'), createWorkflowInstance);

// Statistics route
router.get('/statistics', getWorkflowInstanceStatistics);

/**
 * @swagger
 * /api/workflow-instances/{id}:
 *   get:
 *     summary: Get a workflow instance by ID
 *     tags: [Workflow Instances]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow instance ID
 *     responses:
 *       200:
 *         description: Workflow instance retrieved successfully
 */
router.route('/:id')
  .get(getWorkflowInstance)
  .put(authorize('admin', 'tax_preparer'), updateWorkflowInstance)
  .delete(authorize('admin'), deleteWorkflowInstance);

// Workflow control routes
router.post('/:id/advance', authorize('admin', 'tax_preparer'), advanceWorkflow);
router.post('/:id/pause', authorize('admin', 'tax_preparer'), pauseWorkflow);
router.post('/:id/resume', authorize('admin', 'tax_preparer'), resumeWorkflow);
router.post('/:id/cancel', authorize('admin'), cancelWorkflow);
router.get('/:id/progress', getWorkflowProgress);

module.exports = router;