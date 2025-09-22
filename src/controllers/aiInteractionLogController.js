const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const AiInteractionLogService = require('../services/aiInteractionLogService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     AiInteractionLog:
 *       type: object
 *       required:
 *         - userId
 *         - interactionType
 *         - aiModel
 *         - inputData
 *       properties:
 *         userId:
 *           type: string
 *           description: User ID who initiated the AI interaction
 *         sessionId:
 *           type: string
 *           description: Session ID for grouping related interactions
 *         interactionType:
 *           type: string
 *           enum: [document_analysis, tax_calculation, workflow_assistance, chat, form_completion]
 *           description: Type of AI interaction
 *         aiModel:
 *           type: string
 *           description: AI model used for the interaction
 *         inputData:
 *           type: object
 *           description: Input data sent to AI
 *         outputData:
 *           type: object
 *           description: Output data received from AI
 *         promptTokens:
 *           type: number
 *           description: Number of tokens in the prompt
 *         completionTokens:
 *           type: number
 *           description: Number of tokens in the completion
 *         totalTokens:
 *           type: number
 *           description: Total tokens used
 *         cost:
 *           type: number
 *           description: Cost of the AI interaction
 *         responseTime:
 *           type: number
 *           description: Response time in milliseconds
 *         status:
 *           type: string
 *           enum: [success, error, timeout]
 *           description: Status of the interaction
 *         errorMessage:
 *           type: string
 *           description: Error message if interaction failed
 *         confidence:
 *           type: number
 *           description: Confidence score of AI response
 *         entityId:
 *           type: string
 *           description: Related entity ID (client, tax filing, etc.)
 *         entityType:
 *           type: string
 *           description: Type of related entity
 *         metadata:
 *           type: object
 *           description: Additional metadata
 */

/**
 * @swagger
 * /api/ai-interaction-logs:
 *   get:
 *     summary: Get AI interaction logs with filtering and pagination
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: sessionId
 *         schema:
 *           type: string
 *         description: Filter by session ID
 *       - in: query
 *         name: interactionType
 *         schema:
 *           type: string
 *           enum: [document_analysis, tax_calculation, workflow_assistance, chat, form_completion]
 *         description: Filter by interaction type
 *       - in: query
 *         name: aiModel
 *         schema:
 *           type: string
 *         description: Filter by AI model
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [success, error, timeout]
 *         description: Filter by status
 *       - in: query
 *         name: entityId
 *         schema:
 *           type: string
 *         description: Filter by entity ID
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *         description: Filter by entity type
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
 *         description: AI interaction logs retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('userId').optional().isMongoId().withMessage('Invalid user ID'),
    query('sessionId').optional().isString().withMessage('Session ID must be a string'),
    query('interactionType').optional().isIn(['document_analysis', 'tax_calculation', 'workflow_assistance', 'chat', 'form_completion']).withMessage('Invalid interaction type'),
    query('aiModel').optional().isString().withMessage('AI model must be a string'),
    query('status').optional().isIn(['success', 'error', 'timeout']).withMessage('Invalid status'),
    query('entityId').optional().isMongoId().withMessage('Invalid entity ID'),
    query('entityType').optional().isString().withMessage('Entity type must be a string'),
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
        userId: req.query.userId,
        sessionId: req.query.sessionId,
        interactionType: req.query.interactionType,
        aiModel: req.query.aiModel,
        status: req.query.status,
        entityId: req.query.entityId,
        entityType: req.query.entityType
      };

      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 10
      };

      const result = await AiInteractionLogService.getAiInteractionLogs(
        filters, 
        pagination, 
        req.user.role, 
        req.user.id
      );

      apiResponse(res, 200, 'AI interaction logs retrieved successfully', result);
    } catch (error) {
      console.error('Error getting AI interaction logs:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs/{id}:
 *   get:
 *     summary: Get AI interaction log by ID
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI interaction log ID
 *     responses:
 *       200:
 *         description: AI interaction log retrieved successfully
 *       404:
 *         description: AI interaction log not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI interaction log ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiInteractionLog = await AiInteractionLogService.getAiInteractionLogById(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI interaction log retrieved successfully', aiInteractionLog);
    } catch (error) {
      console.error('Error getting AI interaction log:', error);
      if (error.message === 'AI_INTERACTION_LOG_NOT_FOUND') {
        return apiResponse(res, 404, 'AI interaction log not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs:
 *   post:
 *     summary: Create a new AI interaction log
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - interactionType
 *               - aiModel
 *               - inputData
 *             properties:
 *               sessionId:
 *                 type: string
 *                 description: Session ID for grouping related interactions
 *               interactionType:
 *                 type: string
 *                 enum: [document_analysis, tax_calculation, workflow_assistance, chat, form_completion]
 *                 description: Type of AI interaction
 *               aiModel:
 *                 type: string
 *                 description: AI model used for the interaction
 *               inputData:
 *                 type: object
 *                 description: Input data sent to AI
 *               outputData:
 *                 type: object
 *                 description: Output data received from AI
 *               promptTokens:
 *                 type: number
 *                 description: Number of tokens in the prompt
 *               completionTokens:
 *                 type: number
 *                 description: Number of tokens in the completion
 *               totalTokens:
 *                 type: number
 *                 description: Total tokens used
 *               cost:
 *                 type: number
 *                 description: Cost of the AI interaction
 *               responseTime:
 *                 type: number
 *                 description: Response time in milliseconds
 *               status:
 *                 type: string
 *                 enum: [success, error, timeout]
 *                 description: Status of the interaction
 *               errorMessage:
 *                 type: string
 *                 description: Error message if interaction failed
 *               confidence:
 *                 type: number
 *                 description: Confidence score of AI response
 *               entityId:
 *                 type: string
 *                 description: Related entity ID
 *               entityType:
 *                 type: string
 *                 description: Type of related entity
 *               metadata:
 *                 type: object
 *                 description: Additional metadata
 *     responses:
 *       201:
 *         description: AI interaction log created successfully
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
    body('sessionId').optional().isString().withMessage('Session ID must be a string'),
    body('interactionType').isIn(['document_analysis', 'tax_calculation', 'workflow_assistance', 'chat', 'form_completion']).withMessage('Invalid interaction type'),
    body('aiModel').isString().notEmpty().withMessage('AI model is required'),
    body('inputData').isObject().withMessage('Input data must be an object'),
    body('outputData').optional().isObject().withMessage('Output data must be an object'),
    body('promptTokens').optional().isInt({ min: 0 }).withMessage('Prompt tokens must be a non-negative integer'),
    body('completionTokens').optional().isInt({ min: 0 }).withMessage('Completion tokens must be a non-negative integer'),
    body('totalTokens').optional().isInt({ min: 0 }).withMessage('Total tokens must be a non-negative integer'),
    body('cost').optional().isFloat({ min: 0 }).withMessage('Cost must be a non-negative number'),
    body('responseTime').optional().isInt({ min: 0 }).withMessage('Response time must be a non-negative integer'),
    body('status').optional().isIn(['success', 'error', 'timeout']).withMessage('Invalid status'),
    body('errorMessage').optional().isString().withMessage('Error message must be a string'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('entityId').optional().isMongoId().withMessage('Invalid entity ID'),
    body('entityType').optional().isString().withMessage('Entity type must be a string'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiInteractionLog = await AiInteractionLogService.createAiInteractionLog(
        req.body,
        req.user.id
      );

      apiResponse(res, 201, 'AI interaction log created successfully', aiInteractionLog);
    } catch (error) {
      console.error('Error creating AI interaction log:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs/{id}:
 *   put:
 *     summary: Update AI interaction log
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI interaction log ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               outputData:
 *                 type: object
 *                 description: Output data received from AI
 *               promptTokens:
 *                 type: number
 *                 description: Number of tokens in the prompt
 *               completionTokens:
 *                 type: number
 *                 description: Number of tokens in the completion
 *               totalTokens:
 *                 type: number
 *                 description: Total tokens used
 *               cost:
 *                 type: number
 *                 description: Cost of the AI interaction
 *               responseTime:
 *                 type: number
 *                 description: Response time in milliseconds
 *               status:
 *                 type: string
 *                 enum: [success, error, timeout]
 *                 description: Status of the interaction
 *               errorMessage:
 *                 type: string
 *                 description: Error message if interaction failed
 *               confidence:
 *                 type: number
 *                 description: Confidence score of AI response
 *               metadata:
 *                 type: object
 *                 description: Additional metadata
 *     responses:
 *       200:
 *         description: AI interaction log updated successfully
 *       404:
 *         description: AI interaction log not found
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
    param('id').isMongoId().withMessage('Invalid AI interaction log ID'),
    body('outputData').optional().isObject().withMessage('Output data must be an object'),
    body('promptTokens').optional().isInt({ min: 0 }).withMessage('Prompt tokens must be a non-negative integer'),
    body('completionTokens').optional().isInt({ min: 0 }).withMessage('Completion tokens must be a non-negative integer'),
    body('totalTokens').optional().isInt({ min: 0 }).withMessage('Total tokens must be a non-negative integer'),
    body('cost').optional().isFloat({ min: 0 }).withMessage('Cost must be a non-negative number'),
    body('responseTime').optional().isInt({ min: 0 }).withMessage('Response time must be a non-negative integer'),
    body('status').optional().isIn(['success', 'error', 'timeout']).withMessage('Invalid status'),
    body('errorMessage').optional().isString().withMessage('Error message must be a string'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiInteractionLog = await AiInteractionLogService.updateAiInteractionLog(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI interaction log updated successfully', aiInteractionLog);
    } catch (error) {
      console.error('Error updating AI interaction log:', error);
      if (error.message === 'AI_INTERACTION_LOG_NOT_FOUND') {
        return apiResponse(res, 404, 'AI interaction log not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs/{id}:
 *   delete:
 *     summary: Delete AI interaction log
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI interaction log ID
 *     responses:
 *       200:
 *         description: AI interaction log deleted successfully
 *       404:
 *         description: AI interaction log not found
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
    param('id').isMongoId().withMessage('Invalid AI interaction log ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      await AiInteractionLogService.deleteAiInteractionLog(
        req.params.id,
        req.user.role
      );

      apiResponse(res, 200, 'AI interaction log deleted successfully');
    } catch (error) {
      console.error('Error deleting AI interaction log:', error);
      if (error.message === 'AI_INTERACTION_LOG_NOT_FOUND') {
        return apiResponse(res, 404, 'AI interaction log not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs/session/{sessionId}:
 *   get:
 *     summary: Get AI interaction logs by session ID
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *         description: Session ID
 *     responses:
 *       200:
 *         description: AI interaction logs retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/session/:sessionId',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('sessionId').isString().notEmpty().withMessage('Session ID is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiInteractionLogs = await AiInteractionLogService.getAiInteractionLogsBySession(
        req.params.sessionId,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI interaction logs retrieved successfully', aiInteractionLogs);
    } catch (error) {
      console.error('Error getting AI interaction logs by session:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs/statistics:
 *   get:
 *     summary: Get AI interaction statistics
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: interactionType
 *         schema:
 *           type: string
 *           enum: [document_analysis, tax_calculation, workflow_assistance, chat, form_completion]
 *         description: Filter by interaction type
 *       - in: query
 *         name: aiModel
 *         schema:
 *           type: string
 *         description: Filter by AI model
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
    query('interactionType').optional().isIn(['document_analysis', 'tax_calculation', 'workflow_assistance', 'chat', 'form_completion']).withMessage('Invalid interaction type'),
    query('aiModel').optional().isString().withMessage('AI model must be a string'),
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
        interactionType: req.query.interactionType,
        aiModel: req.query.aiModel,
        dateRange: {
          start: req.query['dateRange[start]'],
          end: req.query['dateRange[end]']
        }
      };

      const statistics = await AiInteractionLogService.getAiInteractionStatistics(
        filters,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Statistics retrieved successfully', statistics);
    } catch (error) {
      console.error('Error getting AI interaction statistics:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-interaction-logs/entity/{entityId}:
 *   get:
 *     summary: Get AI interaction logs by entity
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: entityId
 *         required: true
 *         schema:
 *           type: string
 *         description: Entity ID
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *         description: Entity type
 *     responses:
 *       200:
 *         description: AI interaction logs retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/entity/:entityId',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('entityId').isMongoId().withMessage('Invalid entity ID'),
    query('entityType').optional().isString().withMessage('Entity type must be a string')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiInteractionLogs = await AiInteractionLogService.getAiInteractionLogsByEntity(
        req.params.entityId,
        req.query.entityType,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI interaction logs retrieved successfully', aiInteractionLogs);
    } catch (error) {
      console.error('Error getting AI interaction logs by entity:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

module.exports = router