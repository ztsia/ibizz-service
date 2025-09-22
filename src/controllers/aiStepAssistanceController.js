const { body, param, query, validationResult } = require('express-validator');
const AiStepAssistanceService = require('../services/aiStepAssistanceService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * AI Step Assistance Controller
 * Handles AI-powered step assistance operations
 */
class AiStepAssistanceController {
  constructor() {
    this.aiStepAssistanceService = new AiStepAssistanceService();
  }

  /**
   * Get all AI step assistances
   * @route GET /api/ai-step-assistances
   * @access Private
   */
  async getAllAssistances(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, assistanceType, status, userId, workflowId } = req.query;
      const filters = {};
      
      if (assistanceType) filters.assistanceType = assistanceType;
      if (status) filters.status = status;
      if (userId) filters.userId = userId;
      if (workflowId) filters.workflowId = workflowId;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const assistances = await this.aiStepAssistanceService.getAllAssistances(filters, options);
      return apiResponse.successResponseWithData(res, 'AI step assistances retrieved successfully.', assistances);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get AI step assistance by ID
   * @route GET /api/ai-step-assistances/:id
   * @access Private
   */
  async getAssistanceById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const assistance = await this.aiStepAssistanceService.getAssistanceById(req.params.id);
      if (!assistance) {
        return apiResponse.notFoundResponse(res, 'AI step assistance not found.');
      }

      return apiResponse.successResponseWithData(res, 'AI step assistance retrieved successfully.', assistance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new AI step assistance
   * @route POST /api/ai-step-assistances
   * @access Private
   */
  async createAssistance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const assistanceData = {
        ...req.body,
        requestedBy: req.user.id
      };

      const assistance = await this.aiStepAssistanceService.createAssistance(assistanceData);
      return apiResponse.successResponseWithData(res, 'AI step assistance created successfully.', assistance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update AI step assistance
   * @route PUT /api/ai-step-assistances/:id
   * @access Private
   */
  async updateAssistance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const assistance = await this.aiStepAssistanceService.updateAssistance(req.params.id, updateData);
      if (!assistance) {
        return apiResponse.notFoundResponse(res, 'AI step assistance not found.');
      }

      return apiResponse.successResponseWithData(res, 'AI step assistance updated successfully.', assistance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete AI step assistance
   * @route DELETE /api/ai-step-assistances/:id
   * @access Private
   */
  async deleteAssistance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const assistance = await this.aiStepAssistanceService.deleteAssistance(req.params.id);
      if (!assistance) {
        return apiResponse.notFoundResponse(res, 'AI step assistance not found.');
      }

      return apiResponse.successResponse(res, 'AI step assistance deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get assistances by user
   * @route GET /api/ai-step-assistances/user/:userId
   * @access Private
   */
  async getAssistancesByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, assistanceType, status } = req.query;
      const filters = {};
      
      if (assistanceType) filters.assistanceType = assistanceType;
      if (status) filters.status = status;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const assistances = await this.aiStepAssistanceService.getAssistancesByUser(
        req.params.userId,
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'User AI step assistances retrieved successfully.', assistances);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get assistances by workflow
   * @route GET /api/ai-step-assistances/workflow/:workflowId
   * @access Private
   */
  async getAssistancesByWorkflow(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, assistanceType, status } = req.query;
      const filters = {};
      
      if (assistanceType) filters.assistanceType = assistanceType;
      if (status) filters.status = status;

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const assistances = await this.aiStepAssistanceService.getAssistancesByWorkflow(
        req.params.workflowId,
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'Workflow AI step assistances retrieved successfully.', assistances);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Request AI assistance
   * @route POST /api/ai-step-assistances/:id/request
   * @access Private
   */
  async requestAssistance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { query, context } = req.body;
      const assistance = await this.aiStepAssistanceService.requestAssistance(
        req.params.id,
        query,
        context,
        req.user.id
      );
      
      if (!assistance) {
        return apiResponse.notFoundResponse(res, 'AI step assistance not found.');
      }

      return apiResponse.successResponseWithData(res, 'AI assistance requested successfully.', assistance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get AI suggestions
   * @route POST /api/ai-step-assistances/suggestions
   * @access Private
   */
  async getAISuggestions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { stepType, currentData, context } = req.body;
      const suggestions = await this.aiStepAssistanceService.getAISuggestions(
        stepType,
        currentData,
        context,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'AI suggestions generated successfully.', suggestions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Validate data with AI
   * @route POST /api/ai-step-assistances/validate
   * @access Private
   */
  async validateWithAI(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { data, validationType, rules } = req.body;
      const validation = await this.aiStepAssistanceService.validateWithAI(
        data,
        validationType,
        rules,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'AI validation completed successfully.', validation);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Generate AI recommendations
   * @route POST /api/ai-step-assistances/recommendations
   * @access Private
   */
  async generateRecommendations(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { workflowId, stepId, userProfile, historicalData } = req.body;
      const recommendations = await this.aiStepAssistanceService.generateRecommendations(
        workflowId,
        stepId,
        userProfile,
        historicalData,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'AI recommendations generated successfully.', recommendations);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Process AI assistance
   * @route POST /api/ai-step-assistances/:id/process
   * @access Private
   */
  async processAssistance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const assistance = await this.aiStepAssistanceService.processAssistance(req.params.id, req.user.id);
      if (!assistance) {
        return apiResponse.notFoundResponse(res, 'AI step assistance not found.');
      }

      return apiResponse.successResponseWithData(res, 'AI assistance processed successfully.', assistance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Rate AI assistance
   * @route POST /api/ai-step-assistances/:id/rate
   * @access Private
   */
  async rateAssistance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { rating, feedback } = req.body;
      const assistance = await this.aiStepAssistanceService.rateAssistance(
        req.params.id,
        rating,
        feedback,
        req.user.id
      );
      
      if (!assistance) {
        return apiResponse.notFoundResponse(res, 'AI step assistance not found.');
      }

      return apiResponse.successResponseWithData(res, 'AI assistance rated successfully.', assistance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get AI assistance history
   * @route GET /api/ai-step-assistances/history
   * @access Private
   */
  async getAssistanceHistory(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, userId, workflowId, assistanceType, startDate, endDate } = req.query;
      const filters = {};
      
      if (userId) filters.userId = userId;
      if (workflowId) filters.workflowId = workflowId;
      if (assistanceType) filters.assistanceType = assistanceType;
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };

      const history = await this.aiStepAssistanceService.getAllAssistances(filters, options);
      return apiResponse.successResponseWithData(res, 'AI assistance history retrieved successfully.', history);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get AI assistance statistics
   * @route GET /api/ai-step-assistances/stats
   * @access Private
   */
  async getAssistanceStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, userId, workflowId, assistanceType, groupBy = 'day' } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (userId) filters.userId = userId;
      if (workflowId) filters.workflowId = workflowId;
      if (assistanceType) filters.assistanceType = assistanceType;

      const stats = await this.aiStepAssistanceService.getAssistanceStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'AI assistance statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get AI model performance
   * @route GET /api/ai-step-assistances/performance
   * @access Private (Admin only)
   */
  async getModelPerformance(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { startDate, endDate, modelType } = req.query;
      const filters = {};
      
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (modelType) filters.modelType = modelType;

      const performance = await this.aiStepAssistanceService.getModelPerformance(filters);
      return apiResponse.successResponseWithData(res, 'AI model performance retrieved successfully.', performance);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Train AI model
   * @route POST /api/ai-step-assistances/train
   * @access Private (Admin only)
   */
  async trainModel(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { modelType, trainingData, parameters } = req.body;
      const result = await this.aiStepAssistanceService.trainModel(
        modelType,
        trainingData,
        parameters,
        req.user.id
      );
      
      return apiResponse.successResponseWithData(res, 'AI model training initiated successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateAssistanceId = [
  param('id').isMongoId().withMessage('Invalid assistance ID')
];

const validateUserId = [
  param('userId').isMongoId().withMessage('Invalid user ID')
];

const validateWorkflowId = [
  param('workflowId').isMongoId().withMessage('Invalid workflow ID')
];

const validateCreateAssistance = [
  body('assistanceType').isIn(['suggestion', 'validation', 'recommendation', 'completion', 'explanation']).withMessage('Valid assistance type is required'),
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('workflowId').optional().isMongoId().withMessage('Invalid workflow ID'),
  body('stepId').optional().isMongoId().withMessage('Invalid step ID'),
  body('query').notEmpty().withMessage('Query is required'),
  body('context').optional().isObject().withMessage('Context must be an object'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Valid priority is required')
];

const validateUpdateAssistance = [
  body('assistanceType').optional().isIn(['suggestion', 'validation', 'recommendation', 'completion', 'explanation']).withMessage('Valid assistance type is required'),
  body('query').optional().notEmpty().withMessage('Query cannot be empty'),
  body('context').optional().isObject().withMessage('Context must be an object'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Valid priority is required'),
  body('status').optional().isIn(['pending', 'processing', 'completed', 'failed', 'cancelled']).withMessage('Valid status is required')
];

const validateRequestAssistance = [
  body('query').notEmpty().withMessage('Query is required'),
  body('context').optional().isObject().withMessage('Context must be an object')
];

const validateGetSuggestions = [
  body('stepType').notEmpty().withMessage('Step type is required'),
  body('currentData').optional().isObject().withMessage('Current data must be an object'),
  body('context').optional().isObject().withMessage('Context must be an object')
];

const validateAIValidation = [
  body('data').isObject().withMessage('Data is required and must be an object'),
  body('validationType').isIn(['tax_form', 'financial_data', 'document', 'compliance', 'general']).withMessage('Valid validation type is required'),
  body('rules').optional().isArray().withMessage('Rules must be an array')
];

const validateGenerateRecommendations = [
  body('workflowId').isMongoId().withMessage('Valid workflow ID is required'),
  body('stepId').optional().isMongoId().withMessage('Invalid step ID'),
  body('userProfile').optional().isObject().withMessage('User profile must be an object'),
  body('historicalData').optional().isObject().withMessage('Historical data must be an object')
];

const validateRateAssistance = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('feedback').optional().isString().withMessage('Feedback must be a string')
];

const validateTrainModel = [
  body('modelType').isIn(['suggestion', 'validation', 'recommendation', 'completion']).withMessage('Valid model type is required'),
  body('trainingData').isArray({ min: 1 }).withMessage('Training data is required and must be an array'),
  body('parameters').optional().isObject().withMessage('Parameters must be an object')
];

const validateStatsQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('workflowId').optional().isMongoId().withMessage('Invalid workflow ID'),
  query('assistanceType').optional().isIn(['suggestion', 'validation', 'recommendation', 'completion', 'explanation']).withMessage('Valid assistance type is required'),
  query('groupBy').optional().isIn(['hour', 'day', 'week', 'month']).withMessage('Valid groupBy parameter is required')
];

const validatePerformanceQuery = [
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('modelType').optional().isIn(['suggestion', 'validation', 'recommendation', 'completion']).withMessage('Valid model type is required')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('assistanceType').optional().isIn(['suggestion', 'validation', 'recommendation', 'completion', 'explanation']).withMessage('Valid assistance type is required'),
  query('status').optional().isIn(['pending', 'processing', 'completed', 'failed', 'cancelled']).withMessage('Valid status is required'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('workflowId').optional().isMongoId().withMessage('Invalid workflow ID')
];

const validateHistoryQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('userId').optional().isMongoId().withMessage('Invalid user ID'),
  query('workflowId').optional().isMongoId().withMessage('Invalid workflow ID'),
  query('assistanceType').optional().isIn(['suggestion', 'validation', 'recommendation', 'completion', 'explanation']).withMessage('Valid assistance type is required'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required')
];

module.exports = {
  AiStepAssistanceController,
  validateAssistanceId,
  validateUserId,
  validateWorkflowId,
  validateCreateAssistance,
  validateUpdateAssistance,
  validateRequestAssistance,
  validateGetSuggestions,
  validateAIValidation,
  validateGenerateRecommendations,
  validateRateAssistance,
  validateTrainModel,
  validateStatsQuery,
  validatePerformanceQuery,
  validatePaginationQuery,
  validateHistoryQuery
};