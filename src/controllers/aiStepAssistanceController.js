const { body, param, query, validationResult } = require('express-validator');
const AiStepAssistanceService = require('../services/aiStepAssistanceService');
const { ApiResponse, ERROR_CODES } = require('../utils/apiResponse');

const aiStepAssistanceService = new AiStepAssistanceService();

/**
 * Get all AI step assistances
 * @route GET /api/ai-step-assistances
 * @access Private
 */
const getAiStepAssistances = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, assistanceType, status, userId, workflowId, stepExecutionId } = req.query;
    const filters = {};
    
    if (assistanceType) filters.assistanceType = assistanceType;
    if (status) filters.status = status;
    if (userId) filters.userId = userId;
    if (workflowId) filters.workflowId = workflowId;
    if (stepExecutionId) filters.stepExecutionId = stepExecutionId;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const assistances = await aiStepAssistanceService.getAllAssistances(filters, options);
    return ApiResponse.success(res, 'AI step assistances retrieved successfully.', assistances);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI step assistance by ID
 * @route GET /api/ai-step-assistances/:id
 * @access Private
 */
const getAiStepAssistance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const assistance = await aiStepAssistanceService.getAssistanceById(req.params.id);
    if (!assistance) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI step assistance not found.');
    }

    return ApiResponse.success(res, 'AI step assistance retrieved successfully.', assistance);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Create new AI step assistance
 * @route POST /api/ai-step-assistances
 * @access Private
 */
const createAiStepAssistance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const assistanceData = {
      ...req.body,
      requestedBy: req.user.id
    };

    const assistance = await aiStepAssistanceService.createAssistance(assistanceData);
    return ApiResponse.success(res, 'AI step assistance created successfully.', assistance);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Update AI step assistance
 * @route PUT /api/ai-step-assistances/:id
 * @access Private
 */
const updateAiStepAssistance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const assistance = await aiStepAssistanceService.updateAssistance(req.params.id, updateData);
    if (!assistance) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI step assistance not found.');
    }

    return ApiResponse.success(res, 'AI step assistance updated successfully.', assistance);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Delete AI step assistance
 * @route DELETE /api/ai-step-assistances/:id
 * @access Private
 */
const deleteAiStepAssistance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const assistance = await aiStepAssistanceService.deleteAssistance(req.params.id);
    if (!assistance) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI step assistance not found.');
    }

    return ApiResponse.success(res, 'AI step assistance deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get assistance by step
 * @route GET /api/ai-step-assistances/step/:stepId
 * @access Private
 */
const getAssistanceByStep = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, assistanceType, status } = req.query;
    const filters = { stepId: req.params.stepId };
    
    if (assistanceType) filters.assistanceType = assistanceType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const assistances = await aiStepAssistanceService.getAllAssistances(filters, options);
    return ApiResponse.success(res, 'Step assistances retrieved successfully.', assistances);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Request step assistance
 * @route POST /api/ai-step-assistances/request
 * @access Private
 */
const requestStepAssistance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { assistanceId, query, context } = req.body;
    
    const assistance = await aiStepAssistanceService.requestAssistance(
      assistanceId,
      query,
      context,
      req.user.id
    );
    
    return ApiResponse.success(res, 'Step assistance requested successfully.', assistance);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI step assistance statistics
 * @route GET /api/ai-step-assistances/statistics
 * @access Private
 */
const getAiStepAssistanceStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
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

    const stats = await aiStepAssistanceService.getAssistanceStats(filters, groupBy);
    return ApiResponse.success(res, 'AI assistance statistics retrieved successfully.', stats);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

module.exports = {
  createAiStepAssistance,
  getAiStepAssistances,
  getAiStepAssistance,
  updateAiStepAssistance,
  deleteAiStepAssistance,
  getAssistanceByStep,
  requestStepAssistance,
  getAiStepAssistanceStatistics
};