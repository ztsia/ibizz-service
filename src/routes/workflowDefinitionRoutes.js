const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createWorkflowDefinition,
  getWorkflowDefinitions,
  getWorkflowDefinition,
  updateWorkflowDefinition,
  deleteWorkflowDefinition,
  getWorkflowDefinitionsByType,
  activateWorkflowDefinition,
  deactivateWorkflowDefinition,
  getWorkflowDefinitionStatistics
} = require('../controllers/workflowDefinitionController');

/**
 * @swagger
 * components:
 *   schemas:
 *     WorkflowDefinition:
 *       type: object
 *       required:
 *         - workflowName
 *         - workflowType
 *         - entityType
 *       properties:
 *         workflowName:
 *           type: string
 *           description: Workflow name
 *         workflowType:
 *           type: string
 *           enum: [tax_filing, document_processing, client_onboarding]
 *           description: Type of workflow
 *         entityType:
 *           type: string
 *           enum: [corporate, individual, partnership]
 *           description: Entity type
 */

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/workflow-definitions:
 *   get:
 *     summary: Get all workflow definitions
 *     tags: [Workflow Definitions]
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
 *         name: workflowType
 *         schema:
 *           type: string
 *         description: Filter by workflow type
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *         description: Filter by entity type
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: Workflow definitions retrieved successfully
 *   post:
 *     summary: Create a new workflow definition
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkflowDefinition'
 *     responses:
 *       201:
 *         description: Workflow definition created successfully
 */
router.route('/')
  .get(getWorkflowDefinitions)
  .post(authorize('admin'), createWorkflowDefinition);

/**
 * @swagger
 * /api/workflow-definitions/statistics:
 *   get:
 *     summary: Get workflow definition statistics
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
router.get('/statistics', authorize('admin'), getWorkflowDefinitionStatistics);

/**
 * @swagger
 * /api/workflow-definitions/type/{workflowType}:
 *   get:
 *     summary: Get workflow definitions by type
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowType
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow type
 *     responses:
 *       200:
 *         description: Workflow definitions retrieved successfully
 */
router.get('/type/:workflowType', getWorkflowDefinitionsByType);

/**
 * @swagger
 * /api/workflow-definitions/{id}:
 *   get:
 *     summary: Get a workflow definition by ID
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow definition ID
 *     responses:
 *       200:
 *         description: Workflow definition retrieved successfully
 *   put:
 *     summary: Update a workflow definition
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow definition ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkflowDefinition'
 *     responses:
 *       200:
 *         description: Workflow definition updated successfully
 *   delete:
 *     summary: Delete a workflow definition
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow definition ID
 *     responses:
 *       200:
 *         description: Workflow definition deleted successfully
 */
router.route('/:id')
  .get(getWorkflowDefinition)
  .put(authorize('admin'), updateWorkflowDefinition)
  .delete(authorize('admin'), deleteWorkflowDefinition);

/**
 * @swagger
 * /api/workflow-definitions/{id}/activate:
 *   post:
 *     summary: Activate workflow definition
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow definition ID
 *     responses:
 *       200:
 *         description: Workflow definition activated successfully
 */
router.post('/:id/activate', authorize('admin'), activateWorkflowDefinition);

/**
 * @swagger
 * /api/workflow-definitions/{id}/deactivate:
 *   post:
 *     summary: Deactivate workflow definition
 *     tags: [Workflow Definitions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow definition ID
 *     responses:
 *       200:
 *         description: Workflow definition deactivated successfully
 */
router.post('/:id/deactivate', authorize('admin'), deactivateWorkflowDefinition);

module.exports = router;