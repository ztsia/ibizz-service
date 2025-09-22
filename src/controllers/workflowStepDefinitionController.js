const WorkflowStepDefinitionService = require('../services/workflowStepDefinitionService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Create new workflow step definition
 * @route   POST /api/workflow-step-definitions
 * @access  Private/Admin
 */
const createWorkflowStepDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const stepDefinition = await WorkflowStepDefinitionService.createStepDefinition(req.body, req.user.id);
    return ApiResponse.created(res, stepDefinition, 'Workflow step definition created successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    if (error.message === 'STEP_ORDER_CONFLICT') {
      return ApiResponse.error(res, ERROR_CODES.VALIDATION_ERROR, 'Step order already exists in this workflow');
    }
    throw error;
  }
});

/**
 * @desc    Get all workflow step definitions
 * @route   GET /api/workflow-step-definitions
 * @access  Private
 */
const getWorkflowStepDefinitions = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    workflowDefinitionId: req.query.workflowDefinitionId,
    stepType: req.query.stepType,
    isActive: req.query.isActive,
    search: req.query.search
  };

  const pagination = { page, limit };

  const result = await WorkflowStepDefinitionService.getStepDefinitions(filters, pagination, req.user.role, req.user.id);
  
  return ApiResponse.paginated(res, result.stepDefinitions, result.pagination, 'Workflow step definitions retrieved successfully');
});

/**
 * @desc    Get single workflow step definition
 * @route   GET /api/workflow-step-definitions/:id
 * @access  Private
 */
const getWorkflowStepDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const stepDefinition = await WorkflowStepDefinitionService.getStepDefinitionById(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, stepDefinition, 'Workflow step definition retrieved successfully');
  } catch (error) {
    if (error.message === 'STEP_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Update workflow step definition
 * @route   PUT /api/workflow-step-definitions/:id
 * @access  Private/Admin
 */
const updateWorkflowStepDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const stepDefinition = await WorkflowStepDefinitionService.updateStepDefinition(req.params.id, req.body, req.user.role, req.user.id);
    return ApiResponse.success(res, stepDefinition, 'Workflow step definition updated successfully');
  } catch (error) {
    if (error.message === 'STEP_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step definition not found');
    }
    if (error.message === 'STEP_ORDER_CONFLICT') {
      return ApiResponse.error(res, ERROR_CODES.VALIDATION_ERROR, 'Step order already exists in this workflow');
    }
    throw error;
  }
});

/**
 * @desc    Delete workflow step definition
 * @route   DELETE /api/workflow-step-definitions/:id
 * @access  Private/Admin
 */
const deleteWorkflowStepDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await WorkflowStepDefinitionService.deleteStepDefinition(req.params.id, req.user.role);
    return ApiResponse.success(res, null, 'Workflow step definition deleted successfully');
  } catch (error) {
    if (error.message === 'STEP_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step definition not found');
    }
    if (error.message === 'STEP_IN_USE') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_IN_USE, 'Cannot delete step definition that is in use');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow step definitions by workflow
 * @route   GET /api/workflow-step-definitions/workflow/:workflowId
 * @access  Private
 */
const getWorkflowStepDefinitionsByWorkflow = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const stepDefinitions = await WorkflowStepDefinitionService.getStepDefinitionsByWorkflow(req.params.workflowId, req.user.role, req.user.id);
    return ApiResponse.success(res, stepDefinitions, 'Workflow step definitions retrieved successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Reorder workflow step definitions
 * @route   POST /api/workflow-step-definitions/reorder
 * @access  Private/Admin
 */
const reorderWorkflowStepDefinitions = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const result = await WorkflowStepDefinitionService.reorderStepDefinitions(req.body.stepDefinitions, req.user.id);
    return ApiResponse.success(res, result, 'Workflow step definitions reordered successfully');
  } catch (error) {
    if (error.message === 'STEP_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'One or more step definitions not found');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow step definition statistics
 * @route   GET /api/workflow-step-definitions/statistics
 * @access  Private/Admin
 */
const getWorkflowStepDefinitionStatistics = ApiResponse.asyncHandler(async (req, res, next) => {
  const filters = {
    workflowDefinitionId: req.query.workflowDefinitionId,
    stepType: req.query.stepType,
    isActive: req.query.isActive,
    dateRange: {
      start: req.query.startDate,
      end: req.query.endDate
    }
  };

  try {
    const statistics = await WorkflowStepDefinitionService.getStepDefinitionStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, statistics, 'Workflow step definition statistics retrieved successfully');
  } catch (error) {
    throw error;
  }
});

module.exports = {
  createWorkflowStepDefinition,
  getWorkflowStepDefinitions,
  getWorkflowStepDefinition,
  updateWorkflowStepDefinition,
  deleteWorkflowStepDefinition,
  getWorkflowStepDefinitionsByWorkflow,
  reorderWorkflowStepDefinitions,
  getWorkflowStepDefinitionStatistics
};