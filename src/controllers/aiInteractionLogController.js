const { body, param, query, validationResult } = require('express-validator');
const AiInteractionLogService = require('../services/aiInteractionLogService');
const { ApiResponse, ERROR_CODES } = require('../utils/apiResponse');

const aiInteractionLogService = new AiInteractionLogService();

/**
 * Get all AI interaction logs
 * @route GET /api/ai-interaction-logs
 * @access Private
 */
const getAiInteractionLogs = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, userId, sessionId, interactionType, aiModel, status, entityId, entityType } = req.query;
    const filters = {};
    
    if (userId) filters.userId = userId;
    if (sessionId) filters.sessionId = sessionId;
    if (interactionType) filters.interactionType = interactionType;
    if (aiModel) filters.aiModel = aiModel;
    if (status) filters.status = status;
    if (entityId) filters.entityId = entityId;
    if (entityType) filters.entityType = entityType;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const logs = await aiInteractionLogService.getAiInteractionLogs(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI interaction logs retrieved successfully.', logs);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI interaction log by ID
 * @route GET /api/ai-interaction-logs/:id
 * @access Private
 */
const getAiInteractionLog = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const log = await aiInteractionLogService.getAiInteractionLogById(req.params.id, req.user.role, req.user.id);
    if (!log) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI interaction log not found.');
    }

    return ApiResponse.success(res, 'AI interaction log retrieved successfully.', log);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Create new AI interaction log
 * @route POST /api/ai-interaction-logs
 * @access Private
 */
const createAiInteractionLog = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const logData = {
      ...req.body,
      userId: req.user.id
    };

    const log = await aiInteractionLogService.createAiInteractionLog(logData);
    return ApiResponse.success(res, 'AI interaction log created successfully.', log);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Update AI interaction log
 * @route PUT /api/ai-interaction-logs/:id
 * @access Private
 */
const updateAiInteractionLog = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const log = await aiInteractionLogService.updateAiInteractionLog(req.params.id, req.body, req.user.role, req.user.id);
    if (!log) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI interaction log not found.');
    }

    return ApiResponse.success(res, 'AI interaction log updated successfully.', log);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Delete AI interaction log
 * @route DELETE /api/ai-interaction-logs/:id
 * @access Private
 */
const deleteAiInteractionLog = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const log = await aiInteractionLogService.deleteAiInteractionLog(req.params.id, req.user.role, req.user.id);
    if (!log) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI interaction log not found.');
    }

    return ApiResponse.success(res, 'AI interaction log deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI interaction logs by user
 * @route GET /api/ai-interaction-logs/user/:userId
 * @access Private
 */
const getAiInteractionLogsByUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, interactionType, aiModel, status } = req.query;
    const filters = { userId: req.params.userId };
    
    if (interactionType) filters.interactionType = interactionType;
    if (aiModel) filters.aiModel = aiModel;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const logs = await aiInteractionLogService.getAiInteractionLogs(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'User AI interaction logs retrieved successfully.', logs);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI interaction logs by type
 * @route GET /api/ai-interaction-logs/type/:interactionType
 * @access Private
 */
const getAiInteractionLogsByType = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, userId, aiModel, status } = req.query;
    const filters = { interactionType: req.params.interactionType };
    
    if (userId) filters.userId = userId;
    if (aiModel) filters.aiModel = aiModel;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const logs = await aiInteractionLogService.getAiInteractionLogs(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI interaction logs by type retrieved successfully.', logs);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI interaction log statistics
 * @route GET /api/ai-interaction-logs/statistics
 * @access Private
 */
const getAiInteractionLogStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { userId, interactionType, aiModel, startDate, endDate } = req.query;
    const filters = {};
    
    if (userId) filters.userId = userId;
    if (interactionType) filters.interactionType = interactionType;
    if (aiModel) filters.aiModel = aiModel;
    if (startDate && endDate) {
      filters.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const stats = await aiInteractionLogService.getAiInteractionStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI interaction statistics retrieved successfully.', stats);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

module.exports = {
  createAiInteractionLog,
  getAiInteractionLogs,
  getAiInteractionLog,
  updateAiInteractionLog,
  deleteAiInteractionLog,
  getAiInteractionLogsByUser,
  getAiInteractionLogsByType,
  getAiInteractionLogStatistics
};