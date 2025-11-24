const WorkflowInstanceService = require('../services/workflowInstanceService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Create new workflow instance
 * @route   POST /api/workflow-instances
 * @access  Private
 */
const createWorkflowInstance = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const workflowInstance = await WorkflowInstanceService.createWorkflowInstance(req.body, req.user.id);
    return ApiResponse.created(res, workflowInstance, 'Workflow instance created successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    if (error.message === 'ENTITY_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Entity not found');
    }
    throw error;
  }
});

/**
 * @desc    Get all workflow instances
 * @route   GET /api/workflow-instances
 * @access  Private
 */
const getWorkflowInstances = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    workflowDefinitionId: req.query.workflowDefinitionId,
    entityId: req.query.entityId,
    entityType: req.query.entityType,
    status: req.query.status,
    initiatedBy: req.query.initiatedBy,
    search: req.query.search
  };

  const pagination = { page, limit };

  const result = await WorkflowInstanceService.getWorkflowInstances(filters, pagination, req.user.role, req.user.id);
  
  return ApiResponse.paginated(res, result.workflowInstances, result.pagination, 'Workflow instances retrieved successfully');
});

/**
 * @desc    Get single workflow instance
 * @route   GET /api/workflow-instances/:id
 * @access  Private
 */
const getWorkflowInstance = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowInstance = await WorkflowInstanceService.getWorkflowInstanceById(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow instance retrieved successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    throw error;
  }
});

/**
 * @desc    Update workflow instance
 * @route   PUT /api/workflow-instances/:id
 * @access  Private
 */
const updateWorkflowInstance = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const workflowInstance = await WorkflowInstanceService.updateWorkflowInstance(req.params.id, req.body, req.user.role, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow instance updated successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'WORKFLOW_ALREADY_COMPLETED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot update completed workflow instance');
    }
    throw error;
  }
});

/**
 * @desc    Delete workflow instance
 * @route   DELETE /api/workflow-instances/:id
 * @access  Private/Admin
 */
const deleteWorkflowInstance = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await WorkflowInstanceService.deleteWorkflowInstance(req.params.id, req.user.role);
    return ApiResponse.success(res, null, 'Workflow instance deleted successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    throw error;
  }
});

/**
 * @desc    Advance workflow to next step
 * @route   POST /api/workflow-instances/:id/advance
 * @access  Private
 */
const advanceWorkflow = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const workflowInstance = await WorkflowInstanceService.advanceWorkflow(req.params.id, req.body, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow advanced successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'INVALID_STEP_TRANSITION') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Invalid step transition');
    }
    if (error.message === 'WORKFLOW_ALREADY_COMPLETED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Workflow already completed');
    }
    throw error;
  }
});

/**
 * @desc    Complete workflow step
 * @route   POST /api/workflow-instances/:id/complete-step
 * @access  Private
 */
const completeStep = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const workflowInstance = await WorkflowInstanceService.completeStep(req.params.id, req.body, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow step completed successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'STEP_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step not found');
    }
    throw error;
  }
});

/**
 * @desc    Pause workflow instance
 * @route   POST /api/workflow-instances/:id/pause
 * @access  Private
 */
const pauseWorkflow = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowInstance = await WorkflowInstanceService.pauseWorkflow(req.params.id, req.body.reason, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow paused successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'WORKFLOW_ALREADY_COMPLETED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot pause completed workflow');
    }
    throw error;
  }
});

/**
 * @desc    Resume workflow instance
 * @route   POST /api/workflow-instances/:id/resume
 * @access  Private
 */
const resumeWorkflow = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowInstance = await WorkflowInstanceService.resumeWorkflow(req.params.id, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow resumed successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'WORKFLOW_NOT_PAUSED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Workflow is not paused');
    }
    throw error;
  }
});

/**
 * @desc    Cancel workflow instance
 * @route   POST /api/workflow-instances/:id/cancel
 * @access  Private
 */
const cancelWorkflow = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowInstance = await WorkflowInstanceService.cancelWorkflow(req.params.id, req.body.reason, req.user.id);
    return ApiResponse.success(res, workflowInstance, 'Workflow cancelled successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'WORKFLOW_ALREADY_COMPLETED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot cancel completed workflow');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow instance progress
 * @route   GET /api/workflow-instances/:id/progress
 * @access  Private
 */
const getWorkflowProgress = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const progress = await WorkflowInstanceService.getWorkflowProgress(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, progress, 'Workflow progress retrieved successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow instance statistics
 * @route   GET /api/workflow-instances/statistics
 * @access  Private
 */
const getWorkflowInstanceStatistics = ApiResponse.asyncHandler(async (req, res, next) => {
  const filters = {
    workflowDefinitionId: req.query.workflowDefinitionId,
    entityType: req.query.entityType,
    status: req.query.status,
    dateRange: {
      start: req.query.startDate,
      end: req.query.endDate
    }
  };

  try {
    const statistics = await WorkflowInstanceService.getWorkflowInstanceStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, statistics, 'Workflow instance statistics retrieved successfully');
  } catch (error) {
    throw error;
  }
});

module.exports = {
  createWorkflowInstance,
  getWorkflowInstances,
  getWorkflowInstance,
  updateWorkflowInstance,
  deleteWorkflowInstance,
  advanceWorkflow,
  completeStep,
  pauseWorkflow,
  resumeWorkflow,
  cancelWorkflow,
  getWorkflowProgress,
  getWorkflowInstanceStatistics
};