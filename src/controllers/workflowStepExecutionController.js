const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const WorkflowStepExecutionService = require('../services/workflowStepExecutionService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     WorkflowStepExecution:
 *       type: object
 *       required:
 *         - workflowInstanceId
 *         - stepId
 *         - stepName
 *         - stepType
 *         - status
 *       properties:
 *         workflowInstanceId:
 *           type: string
 *           description: Workflow instance ID
 *         stepId:
 *           type: string
 *           description: Step ID from workflow definition
 *         stepName:
 *           type: string
 *           description: Name of the step
 *         stepType:
 *           type: string
 *           enum: [manual, automated, approval, review]
 *           description: Type of step
 *         status:
 *           type: string
 *           enum: [pending, in_progress, completed, failed, skipped]
 *           description: Step execution status
 *         assignedTo:
 *           type: string
 *           description: User ID assigned to execute this step
 *         inputData:
 *           type: object
 *           description: Input data for step execution
 *         outputData:
 *           type: object
 *           description: Output data from step execution
 *         executionOrder:
 *           type: number
 *           description: Order of execution in workflow
 *         startedAt:
 *           type: string
 *           format: date-time
 *           description: Step start timestamp
 *         completedAt:
 *           type: string
 *           format: date-time
 *           description: Step completion timestamp
 *         duration:
 *           type: number
 *           description: Step execution duration in milliseconds
 *         errorMessage:
 *           type: string
 *           description: Error message if step failed
 *         retryCount:
 *           type: number
 *           description: Number of retry attempts
 *         metadata:
 *           type: object
 *           description: Additional step metadata
 */

/**
 * @swagger
 * /api/workflow-step-executions:
 *   get:
 *     summary: Get workflow step executions with filtering and pagination
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: workflowInstanceId
 *         schema:
 *           type: string
 *         description: Filter by workflow instance ID
 *       - in: query
 *         name: stepId
 *         schema:
 *           type: string
 *         description: Filter by step ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, in_progress, completed, failed, skipped]
 *         description: Filter by status
 *       - in: query
 *         name: assignedTo
 *         schema:
 *           type: string
 *         description: Filter by assigned user
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Step executions retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('workflowInstanceId').optional().isMongoId().withMessage('Invalid workflow instance ID'),
    query('stepId').optional().isString().withMessage('Step ID must be a string'),
    query('status').optional().isIn(['pending', 'in_progress', 'completed', 'failed', 'skipped']).withMessage('Invalid status'),
    query('assignedTo').optional().isMongoId().withMessage('Invalid assigned user ID'),
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        workflowInstanceId: req.query.workflowInstanceId,
        stepId: req.query.stepId,
        status: req.query.status,
        assignedTo: req.query.assignedTo
      };

      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 10
      };

      const result = await WorkflowStepExecutionService.getStepExecutions(
        filters, 
        pagination, 
        req.user.role, 
        req.user.id
      );

      apiResponse(res, 200, 'Step executions retrieved successfully', result);
    } catch (error) {
      console.error('Error getting step executions:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step executions not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}:
 *   get:
 *     summary: Get workflow step execution by ID
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     responses:
 *       200:
 *         description: Step execution retrieved successfully
 *       404:
 *         description: Step execution not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.getStepExecutionById(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Step execution retrieved successfully', stepExecution);
    } catch (error) {
      console.error('Error getting step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions:
 *   post:
 *     summary: Create a new workflow step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - workflowInstanceId
 *               - stepId
 *               - stepName
 *               - stepType
 *             properties:
 *               workflowInstanceId:
 *                 type: string
 *                 description: Workflow instance ID
 *               stepId:
 *                 type: string
 *                 description: Step ID from workflow definition
 *               stepName:
 *                 type: string
 *                 description: Name of the step
 *               stepType:
 *                 type: string
 *                 enum: [manual, automated, approval, review]
 *                 description: Type of step
 *               assignedTo:
 *                 type: string
 *                 description: User ID assigned to execute this step
 *               inputData:
 *                 type: object
 *                 description: Input data for step execution
 *               executionOrder:
 *                 type: number
 *                 description: Order of execution in workflow
 *               metadata:
 *                 type: object
 *                 description: Additional step metadata
 *     responses:
 *       201:
 *         description: Step execution created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    body('workflowInstanceId').isMongoId().withMessage('Invalid workflow instance ID'),
    body('stepId').isString().notEmpty().withMessage('Step ID is required'),
    body('stepName').isString().notEmpty().withMessage('Step name is required'),
    body('stepType').isIn(['manual', 'automated', 'approval', 'review']).withMessage('Invalid step type'),
    body('assignedTo').optional().isMongoId().withMessage('Invalid assigned user ID'),
    body('inputData').optional().isObject().withMessage('Input data must be an object'),
    body('executionOrder').optional().isInt({ min: 0 }).withMessage('Execution order must be a non-negative integer'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.createStepExecution(
        req.body,
        req.user.id
      );

      apiResponse(res, 201, 'Step execution created successfully', stepExecution);
    } catch (error) {
      console.error('Error creating step execution:', error);
      if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
        return apiResponse(res, 404, 'Workflow instance not found');
      }
      if (error.message === 'STEP_ALREADY_EXISTS') {
        return apiResponse(res, 409, 'Step execution already exists');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}:
 *   put:
 *     summary: Update workflow step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, in_progress, completed, failed, skipped]
 *                 description: Step execution status
 *               assignedTo:
 *                 type: string
 *                 description: User ID assigned to execute this step
 *               inputData:
 *                 type: object
 *                 description: Input data for step execution
 *               outputData:
 *                 type: object
 *                 description: Output data from step execution
 *               errorMessage:
 *                 type: string
 *                 description: Error message if step failed
 *               metadata:
 *                 type: object
 *                 description: Additional step metadata
 *     responses:
 *       200:
 *         description: Step execution updated successfully
 *       404:
 *         description: Step execution not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.put('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID'),
    body('status').optional().isIn(['pending', 'in_progress', 'completed', 'failed', 'skipped']).withMessage('Invalid status'),
    body('assignedTo').optional().isMongoId().withMessage('Invalid assigned user ID'),
    body('inputData').optional().isObject().withMessage('Input data must be an object'),
    body('outputData').optional().isObject().withMessage('Output data must be an object'),
    body('errorMessage').optional().isString().withMessage('Error message must be a string'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.updateStepExecution(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Step execution updated successfully', stepExecution);
    } catch (error) {
      console.error('Error updating step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      if (error.message === 'STEP_ALREADY_COMPLETED') {
        return apiResponse(res, 400, 'Step execution is already completed');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}:
 *   delete:
 *     summary: Delete workflow step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     responses:
 *       200:
 *         description: Step execution deleted successfully
 *       404:
 *         description: Step execution not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.delete('/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      await WorkflowStepExecutionService.deleteStepExecution(
        req.params.id,
        req.user.role
      );

      apiResponse(res, 200, 'Step execution deleted successfully');
    } catch (error) {
      console.error('Error deleting step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}/start:
 *   post:
 *     summary: Start step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               inputData:
 *                 type: object
 *                 description: Input data for step execution
 *     responses:
 *       200:
 *         description: Step execution started successfully
 *       404:
 *         description: Step execution not found
 *       400:
 *         description: Step cannot be started
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/start',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID'),
    body('inputData').optional().isObject().withMessage('Input data must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.startStepExecution(
        req.params.id,
        req.body.inputData,
        req.user.id
      );

      apiResponse(res, 200, 'Step execution started successfully', stepExecution);
    } catch (error) {
      console.error('Error starting step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      if (error.message === 'STEP_ALREADY_STARTED') {
        return apiResponse(res, 400, 'Step execution already started');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}/complete:
 *   post:
 *     summary: Complete step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - outputData
 *             properties:
 *               outputData:
 *                 type: object
 *                 description: Output data from step execution
 *               notes:
 *                 type: string
 *                 description: Completion notes
 *     responses:
 *       200:
 *         description: Step execution completed successfully
 *       404:
 *         description: Step execution not found
 *       400:
 *         description: Step cannot be completed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/complete',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID'),
    body('outputData').isObject().withMessage('Output data is required and must be an object'),
    body('notes').optional().isString().withMessage('Notes must be a string')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.completeStepExecution(
        req.params.id,
        req.body.outputData,
        req.body.notes,
        req.user.id
      );

      apiResponse(res, 200, 'Step execution completed successfully', stepExecution);
    } catch (error) {
      console.error('Error completing step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      if (error.message === 'STEP_NOT_IN_PROGRESS') {
        return apiResponse(res, 400, 'Step execution is not in progress');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}/fail:
 *   post:
 *     summary: Mark step execution as failed
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - errorMessage
 *             properties:
 *               errorMessage:
 *                 type: string
 *                 description: Error message describing the failure
 *               canRetry:
 *                 type: boolean
 *                 description: Whether the step can be retried
 *     responses:
 *       200:
 *         description: Step execution marked as failed successfully
 *       404:
 *         description: Step execution not found
 *       400:
 *         description: Step cannot be failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/fail',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID'),
    body('errorMessage').isString().notEmpty().withMessage('Error message is required'),
    body('canRetry').optional().isBoolean().withMessage('Can retry must be a boolean')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.failStepExecution(
        req.params.id,
        req.body.errorMessage,
        req.body.canRetry,
        req.user.id
      );

      apiResponse(res, 200, 'Step execution marked as failed successfully', stepExecution);
    } catch (error) {
      console.error('Error failing step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/{id}/retry:
 *   post:
 *     summary: Retry failed step execution
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Step execution ID
 *     responses:
 *       200:
 *         description: Step execution retried successfully
 *       404:
 *         description: Step execution not found
 *       400:
 *         description: Step cannot be retried
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/retry',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid step execution ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecution = await WorkflowStepExecutionService.retryStepExecution(
        req.params.id,
        req.user.id
      );

      apiResponse(res, 200, 'Step execution retried successfully', stepExecution);
    } catch (error) {
      console.error('Error retrying step execution:', error);
      if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
        return apiResponse(res, 404, 'Step execution not found');
      }
      if (error.message === 'STEP_NOT_FAILED') {
        return apiResponse(res, 400, 'Step execution is not in failed state');
      }
      if (error.message === 'MAX_RETRIES_EXCEEDED') {
        return apiResponse(res, 400, 'Maximum retry attempts exceeded');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/workflow/{workflowInstanceId}:
 *   get:
 *     summary: Get step executions by workflow instance
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowInstanceId
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow instance ID
 *     responses:
 *       200:
 *         description: Step executions retrieved successfully
 *       404:
 *         description: Workflow instance not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/workflow/:workflowInstanceId',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('workflowInstanceId').isMongoId().withMessage('Invalid workflow instance ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const stepExecutions = await WorkflowStepExecutionService.getStepExecutionsByWorkflow(
        req.params.workflowInstanceId,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Step executions retrieved successfully', stepExecutions);
    } catch (error) {
      console.error('Error getting step executions by workflow:', error);
      if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
        return apiResponse(res, 404, 'Workflow instance not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/workflow-step-executions/statistics:
 *   get:
 *     summary: Get step execution statistics
 *     tags: [Workflow Step Executions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: workflowInstanceId
 *         schema:
 *           type: string
 *         description: Filter by workflow instance ID
 *       - in: query
 *         name: stepType
 *         schema:
 *           type: string
 *           enum: [manual, automated, approval, review]
 *         description: Filter by step type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, in_progress, completed, failed, skipped]
 *         description: Filter by status
 *       - in: query
 *         name: dateRange[start]
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for filtering
 *       - in: query
 *         name: dateRange[end]
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for filtering
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/statistics',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('workflowInstanceId').optional().isMongoId().withMessage('Invalid workflow instance ID'),
    query('stepType').optional().isIn(['manual', 'automated', 'approval', 'review']).withMessage('Invalid step type'),
    query('status').optional().isIn(['pending', 'in_progress', 'completed', 'failed', 'skipped']).withMessage('Invalid status'),
    query('dateRange[start]').optional().isISO8601().withMessage('Invalid start date'),
    query('dateRange[end]').optional().isISO8601().withMessage('Invalid end date')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        workflowInstanceId: req.query.workflowInstanceId,
        stepType: req.query.stepType,
        status: req.query.status,
        dateRange: {
          start: req.query['dateRange[start]'],
          end: req.query['dateRange[end]']
        }
      };

      const statistics = await WorkflowStepExecutionService.getStepExecutionStatistics(
        filters,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Statistics retrieved successfully', statistics);
    } catch (error) {
      console.error('Error getting step execution statistics:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

module.exports = router;