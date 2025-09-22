const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const AiWorkflowStateService = require('../services/aiWorkflowStateService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     AiWorkflowState:
 *       type: object
 *       required:
 *         - workflowInstanceId
 *         - userId
 *         - aiModel
 *         - currentState
 *       properties:
 *         workflowInstanceId:
 *           type: string
 *           description: Workflow instance ID
 *         userId:
 *           type: string
 *           description: User ID associated with the workflow
 *         aiModel:
 *           type: string
 *           description: AI model managing the workflow
 *         currentState:
 *           type: string
 *           description: Current state of the AI workflow
 *         previousState:
 *           type: string
 *           description: Previous state of the AI workflow
 *         stateData:
 *           type: object
 *           description: Data associated with the current state
 *         aiDecisions:
 *           type: array
 *           items:
 *             type: object
 *           description: AI decisions made during workflow
 *         confidence:
 *           type: number
 *           description: Confidence score of current state
 *         nextPossibleStates:
 *           type: array
 *           items:
 *             type: string
 *           description: Possible next states
 *         transitionHistory:
 *           type: array
 *           items:
 *             type: object
 *           description: History of state transitions
 *         errorState:
 *           type: boolean
 *           description: Whether the workflow is in an error state
 *         errorMessage:
 *           type: string
 *           description: Error message if in error state
 *         metadata:
 *           type: object
 *           description: Additional workflow metadata
 */

/**
 * @swagger
 * /api/ai-workflow-states:
 *   get:
 *     summary: Get AI workflow states with filtering and pagination
 *     tags: [AI Workflow States]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: workflowInstanceId
 *         schema:
 *           type: string
 *         description: Filter by workflow instance ID
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: aiModel
 *         schema:
 *           type: string
 *         description: Filter by AI model
 *       - in: query
 *         name: currentState
 *         schema:
 *           type: string
 *         description: Filter by current state
 *       - in: query
 *         name: errorState
 *         schema:
 *           type: boolean
 *         description: Filter by error state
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
 *         description: AI workflow states retrieved successfully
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
    query('userId').optional().isMongoId().withMessage('Invalid user ID'),
    query('aiModel').optional().isString().withMessage('AI model must be a string'),
    query('currentState').optional().isString().withMessage('Current state must be a string'),
    query('errorState').optional().isBoolean().withMessage('Error state must be a boolean'),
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
        userId: req.query.userId,
        aiModel: req.query.aiModel,
        currentState: req.query.currentState,
        errorState: req.query.errorState
      };

      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 10
      };

      const result = await AiWorkflowStateService.getAiWorkflowStates(
        filters, 
        pagination, 
        req.user.role, 
        req.user.id
      );

      apiResponse(res, 200, 'AI workflow states retrieved successfully', result);
    } catch (error) {
      console.error('Error getting AI workflow states:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/{id}:
 *   get:
 *     summary: Get AI workflow state by ID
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
 *       404:
 *         description: AI workflow state not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI workflow state ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiWorkflowState = await AiWorkflowStateService.getAiWorkflowStateById(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI workflow state retrieved successfully', aiWorkflowState);
    } catch (error) {
      console.error('Error getting AI workflow state:', error);
      if (error.message === 'AI_WORKFLOW_STATE_NOT_FOUND') {
        return apiResponse(res, 404, 'AI workflow state not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states:
 *   post:
 *     summary: Create a new AI workflow state
 *     tags: [AI Workflow States]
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
 *               - aiModel
 *               - currentState
 *             properties:
 *               workflowInstanceId:
 *                 type: string
 *                 description: Workflow instance ID
 *               aiModel:
 *                 type: string
 *                 description: AI model managing the workflow
 *               currentState:
 *                 type: string
 *                 description: Current state of the AI workflow
 *               stateData:
 *                 type: object
 *                 description: Data associated with the current state
 *               aiDecisions:
 *                 type: array
 *                 items:
 *                   type: object
 *                 description: AI decisions made during workflow
 *               confidence:
 *                 type: number
 *                 description: Confidence score of current state
 *               nextPossibleStates:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Possible next states
 *               metadata:
 *                 type: object
 *                 description: Additional workflow metadata
 *     responses:
 *       201:
 *         description: AI workflow state created successfully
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
    body('aiModel').isString().notEmpty().withMessage('AI model is required'),
    body('currentState').isString().notEmpty().withMessage('Current state is required'),
    body('stateData').optional().isObject().withMessage('State data must be an object'),
    body('aiDecisions').optional().isArray().withMessage('AI decisions must be an array'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('nextPossibleStates').optional().isArray().withMessage('Next possible states must be an array'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiWorkflowState = await AiWorkflowStateService.createAiWorkflowState(
        req.body,
        req.user.id
      );

      apiResponse(res, 201, 'AI workflow state created successfully', aiWorkflowState);
    } catch (error) {
      console.error('Error creating AI workflow state:', error);
      if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
        return apiResponse(res, 404, 'Workflow instance not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/{id}:
 *   put:
 *     summary: Update AI workflow state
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               currentState:
 *                 type: string
 *                 description: Current state of the AI workflow
 *               stateData:
 *                 type: object
 *                 description: Data associated with the current state
 *               aiDecisions:
 *                 type: array
 *                 items:
 *                   type: object
 *                 description: AI decisions made during workflow
 *               confidence:
 *                 type: number
 *                 description: Confidence score of current state
 *               nextPossibleStates:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Possible next states
 *               errorState:
 *                 type: boolean
 *                 description: Whether the workflow is in an error state
 *               errorMessage:
 *                 type: string
 *                 description: Error message if in error state
 *               metadata:
 *                 type: object
 *                 description: Additional workflow metadata
 *     responses:
 *       200:
 *         description: AI workflow state updated successfully
 *       404:
 *         description: AI workflow state not found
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
    param('id').isMongoId().withMessage('Invalid AI workflow state ID'),
    body('currentState').optional().isString().withMessage('Current state must be a string'),
    body('stateData').optional().isObject().withMessage('State data must be an object'),
    body('aiDecisions').optional().isArray().withMessage('AI decisions must be an array'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('nextPossibleStates').optional().isArray().withMessage('Next possible states must be an array'),
    body('errorState').optional().isBoolean().withMessage('Error state must be a boolean'),
    body('errorMessage').optional().isString().withMessage('Error message must be a string'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiWorkflowState = await AiWorkflowStateService.updateAiWorkflowState(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI workflow state updated successfully', aiWorkflowState);
    } catch (error) {
      console.error('Error updating AI workflow state:', error);
      if (error.message === 'AI_WORKFLOW_STATE_NOT_FOUND') {
        return apiResponse(res, 404, 'AI workflow state not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/{id}:
 *   delete:
 *     summary: Delete AI workflow state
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
 *         description: AI workflow state deleted successfully
 *       404:
 *         description: AI workflow state not found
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
    param('id').isMongoId().withMessage('Invalid AI workflow state ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      await AiWorkflowStateService.deleteAiWorkflowState(
        req.params.id,
        req.user.role
      );

      apiResponse(res, 200, 'AI workflow state deleted successfully');
    } catch (error) {
      console.error('Error deleting AI workflow state:', error);
      if (error.message === 'AI_WORKFLOW_STATE_NOT_FOUND') {
        return apiResponse(res, 404, 'AI workflow state not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/{id}/transition:
 *   post:
 *     summary: Transition AI workflow state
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newState
 *             properties:
 *               newState:
 *                 type: string
 *                 description: New state to transition to
 *               transitionData:
 *                 type: object
 *                 description: Data for the transition
 *               aiDecision:
 *                 type: object
 *                 description: AI decision that triggered the transition
 *               confidence:
 *                 type: number
 *                 description: Confidence score of the transition
 *     responses:
 *       200:
 *         description: AI workflow state transitioned successfully
 *       404:
 *         description: AI workflow state not found
 *       400:
 *         description: Invalid transition or validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/transition',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI workflow state ID'),
    body('newState').isString().notEmpty().withMessage('New state is required'),
    body('transitionData').optional().isObject().withMessage('Transition data must be an object'),
    body('aiDecision').optional().isObject().withMessage('AI decision must be an object'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiWorkflowState = await AiWorkflowStateService.transitionAiWorkflowState(
        req.params.id,
        req.body.newState,
        req.body.transitionData,
        req.body.aiDecision,
        req.body.confidence,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI workflow state transitioned successfully', aiWorkflowState);
    } catch (error) {
      console.error('Error transitioning AI workflow state:', error);
      if (error.message === 'AI_WORKFLOW_STATE_NOT_FOUND') {
        return apiResponse(res, 404, 'AI workflow state not found');
      }
      if (error.message === 'INVALID_STATE_TRANSITION') {
        return apiResponse(res, 400, 'Invalid state transition');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/workflow/{workflowInstanceId}:
 *   get:
 *     summary: Get AI workflow state by workflow instance ID
 *     tags: [AI Workflow States]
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
 *         description: AI workflow state retrieved successfully
 *       404:
 *         description: AI workflow state not found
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

      const aiWorkflowState = await AiWorkflowStateService.getAiWorkflowStateByWorkflowInstance(
        req.params.workflowInstanceId,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI workflow state retrieved successfully', aiWorkflowState);
    } catch (error) {
      console.error('Error getting AI workflow state by workflow instance:', error);
      if (error.message === 'AI_WORKFLOW_STATE_NOT_FOUND') {
        return apiResponse(res, 404, 'AI workflow state not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/{id}/history:
 *   get:
 *     summary: Get AI workflow state transition history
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
 *         description: Transition history retrieved successfully
 *       404:
 *         description: AI workflow state not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id/history',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI workflow state ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const transitionHistory = await AiWorkflowStateService.getAiWorkflowStateHistory(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Transition history retrieved successfully', transitionHistory);
    } catch (error) {
      console.error('Error getting AI workflow state history:', error);
      if (error.message === 'AI_WORKFLOW_STATE_NOT_FOUND') {
        return apiResponse(res, 404, 'AI workflow state not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-workflow-states/statistics:
 *   get:
 *     summary: Get AI workflow state statistics
 *     tags: [AI Workflow States]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: aiModel
 *         schema:
 *           type: string
 *         description: Filter by AI model
 *       - in: query
 *         name: currentState
 *         schema:
 *           type: string
 *         description: Filter by current state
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
    query('userId').optional().isMongoId().withMessage('Invalid user ID'),
    query('aiModel').optional().isString().withMessage('AI model must be a string'),
    query('currentState').optional().isString().withMessage('Current state must be a string'),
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
        userId: req.query.userId,
        aiModel: req.query.aiModel,
        currentState: req.query.currentState,
        dateRange: {
          start: req.query['dateRange[start]'],
          end: req.query['dateRange[end]']
        }
      };

      const statistics = await AiWorkflowStateService.getAiWorkflowStateStatistics(
        filters,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Statistics retrieved successfully', statistics);
    } catch (error) {
      console.error('Error getting AI workflow state statistics:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

module.exports = router;