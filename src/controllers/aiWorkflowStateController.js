const { body, param, query, validationResult } = require('express-validator');
const AiWorkflowStateService = require('../services/aiWorkflowStateService');
const { ApiResponse, ERROR_CODES } = require('../utils/apiResponse');

const aiWorkflowStateService = new AiWorkflowStateService();

/**
 * Get all AI workflow states
 * @route GET /api/ai-workflow-states
 * @access Private
 */
const getAiWorkflowStates = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, workflowInstanceId, userId, aiModel, currentState, errorState } = req.query;
    const filters = {};
    
    if (workflowInstanceId) filters.workflowInstanceId = workflowInstanceId;
    if (userId) filters.userId = userId;
    if (aiModel) filters.aiModel = aiModel;
    if (currentState) filters.currentState = currentState;
    if (errorState !== undefined) filters.errorState = errorState === 'true';

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const states = await aiWorkflowStateService.getAiWorkflowStates(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI workflow states retrieved successfully.', states);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI workflow state by ID
 * @route GET /api/ai-workflow-states/:id
 * @access Private
 */
const getAiWorkflowState = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const state = await aiWorkflowStateService.getAiWorkflowStateById(req.params.id, req.user.role, req.user.id);
    if (!state) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI workflow state not found.');
    }

    return ApiResponse.success(res, 'AI workflow state retrieved successfully.', state);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Create new AI workflow state
 * @route POST /api/ai-workflow-states
 * @access Private
 */
const createAiWorkflowState = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const stateData = {
      ...req.body,
      userId: req.user.id
    };

    const state = await aiWorkflowStateService.createAiWorkflowState(stateData);
    return ApiResponse.success(res, 'AI workflow state created successfully.', state);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Update AI workflow state
 * @route PUT /api/ai-workflow-states/:id
 * @access Private
 */
const updateAiWorkflowState = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const state = await aiWorkflowStateService.updateAiWorkflowState(req.params.id, req.body, req.user.role, req.user.id);
    if (!state) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI workflow state not found.');
    }

    return ApiResponse.success(res, 'AI workflow state updated successfully.', state);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Delete AI workflow state
 * @route DELETE /api/ai-workflow-states/:id
 * @access Private
 */
const deleteAiWorkflowState = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const state = await aiWorkflowStateService.deleteAiWorkflowState(req.params.id, req.user.role, req.user.id);
    if (!state) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI workflow state not found.');
    }

    return ApiResponse.success(res, 'AI workflow state deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI workflow states by instance
 * @route GET /api/ai-workflow-states/instance/:instanceId
 * @access Private
 */
const getAiWorkflowStatesByInstance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, currentState, errorState } = req.query;
    const filters = { workflowInstanceId: req.params.instanceId };
    
    if (currentState) filters.currentState = currentState;
    if (errorState !== undefined) filters.errorState = errorState === 'true';

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const states = await aiWorkflowStateService.getAiWorkflowStates(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI workflow states by instance retrieved successfully.', states);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Update workflow state with AI
 * @route POST /api/ai-workflow-states/update-with-ai
 * @access Private
 */
const updateWorkflowStateWithAI = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const updateData = {
      ...req.body,
      userId: req.user.id
    };

    const state = await aiWorkflowStateService.updateWorkflowStateWithAI(updateData);
    return ApiResponse.success(res, 'Workflow state updated with AI successfully.', state);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI workflow state statistics
 * @route GET /api/ai-workflow-states/statistics
 * @access Private
 */
const getAiWorkflowStateStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { userId, aiModel, currentState, startDate, endDate } = req.query;
    const filters = {};
    
    if (userId) filters.userId = userId;
    if (aiModel) filters.aiModel = aiModel;
    if (currentState) filters.currentState = currentState;
    if (startDate && endDate) {
      filters.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const stats = await aiWorkflowStateService.getAiWorkflowStateStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI workflow state statistics retrieved successfully.', stats);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

module.exports = {
  createAiWorkflowState,
  getAiWorkflowStates,
  getAiWorkflowState,
  updateAiWorkflowState,
  deleteAiWorkflowState,
  getAiWorkflowStatesByInstance,
  updateWorkflowStateWithAI,
  getAiWorkflowStateStatistics
};