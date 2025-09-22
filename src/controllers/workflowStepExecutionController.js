const WorkflowStepExecutionService = require('../services/workflowStepExecutionService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Create new workflow step execution
 * @route   POST /api/workflow-step-executions
 * @access  Private
 */
const createWorkflowStepExecution = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const stepExecution = await WorkflowStepExecutionService.createStepExecution(req.body, req.user.id);
    return ApiResponse.created(res, stepExecution, 'Workflow step execution created successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    if (error.message === 'STEP_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Step definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Get all workflow step executions
 * @route   GET /api/workflow-step-executions
 * @access  Private
 */
const getWorkflowStepExecutions = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    workflowInstanceId: req.query.workflowInstanceId,
    stepId: req.query.stepId,
    status: req.query.status,
    assignedTo: req.query.assignedTo,
    search: req.query.search
  };

  const pagination = { page, limit };

  const result = await WorkflowStepExecutionService.getStepExecutions(filters, pagination, req.user.role, req.user.id);
  
  return ApiResponse.paginated(res, result.stepExecutions, result.pagination, 'Workflow step executions retrieved successfully');
});

/**
 * @desc    Get single workflow step execution
 * @route   GET /api/workflow-step-executions/:id
 * @access  Private
 */
const getWorkflowStepExecution = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const stepExecution = await WorkflowStepExecutionService.getStepExecutionById(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, stepExecution, 'Workflow step execution retrieved successfully');
  } catch (error) {
    if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step execution not found');
    }
    throw error;
  }
});

/**
 * @desc    Update workflow step execution
 * @route   PUT /api/workflow-step-executions/:id
 * @access  Private
 */
const updateWorkflowStepExecution = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const stepExecution = await WorkflowStepExecutionService.updateStepExecution(req.params.id, req.body, req.user.role, req.user.id);
    return ApiResponse.success(res, stepExecution, 'Workflow step execution updated successfully');
  } catch (error) {
    if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step execution not found');
    }
    if (error.message === 'STEP_ALREADY_COMPLETED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot update completed step execution');
    }
    throw error;
  }
});

/**
 * @desc    Delete workflow step execution
 * @route   DELETE /api/workflow-step-executions/:id
 * @access  Private/Admin
 */
const deleteWorkflowStepExecution = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await WorkflowStepExecutionService.deleteStepExecution(req.params.id, req.user.role);
    return ApiResponse.success(res, null, 'Workflow step execution deleted successfully');
  } catch (error) {
    if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step execution not found');
    }
    throw error;
  }
});

/**
 * @desc    Complete workflow step execution
 * @route   POST /api/workflow-step-executions/:id/complete
 * @access  Private
 */
const completeWorkflowStepExecution = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const stepExecution = await WorkflowStepExecutionService.completeStepExecution(req.params.id, req.body, req.user.id);
    return ApiResponse.success(res, stepExecution, 'Workflow step execution completed successfully');
  } catch (error) {
    if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step execution not found');
    }
    if (error.message === 'STEP_ALREADY_COMPLETED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Step execution already completed');
    }
    throw error;
  }
});

/**
 * @desc    Retry workflow step execution
 * @route   POST /api/workflow-step-executions/:id/retry
 * @access  Private
 */
const retryWorkflowStepExecution = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const stepExecution = await WorkflowStepExecutionService.retryStepExecution(req.params.id, req.user.id);
    return ApiResponse.success(res, stepExecution, 'Workflow step execution retried successfully');
  } catch (error) {
    if (error.message === 'STEP_EXECUTION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow step execution not found');
    }
    if (error.message === 'STEP_NOT_FAILED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Step execution is not in failed state');
    }
    if (error.message === 'MAX_RETRIES_EXCEEDED') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Maximum retry attempts exceeded');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow step executions by instance
 * @route   GET /api/workflow-step-executions/instance/:instanceId
 * @access  Private
 */
const getWorkflowStepExecutionsByInstance = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const stepExecutions = await WorkflowStepExecutionService.getStepExecutionsByWorkflow(req.params.instanceId, req.user.role, req.user.id);
    return ApiResponse.success(res, stepExecutions, 'Workflow step executions retrieved successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_INSTANCE_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow instance not found');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow step execution statistics
 * @route   GET /api/workflow-step-executions/statistics
 * @access  Private
 */
const getWorkflowStepExecutionStatistics = ApiResponse.asyncHandler(async (req, res, next) => {
  const filters = {
    workflowInstanceId: req.query.workflowInstanceId,
    stepType: req.query.stepType,
    status: req.query.status,
    dateRange: {
      start: req.query.startDate,
      end: req.query.endDate
    }
  };

  try {
    const statistics = await WorkflowStepExecutionService.getStepExecutionStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, statistics, 'Workflow step execution statistics retrieved successfully');
  } catch (error) {
    throw error;
  }
});

module.exports = {
  createWorkflowStepExecution,
  getWorkflowStepExecutions,
  getWorkflowStepExecution,
  updateWorkflowStepExecution,
  deleteWorkflowStepExecution,
  completeWorkflowStepExecution,
  retryWorkflowStepExecution,
  getWorkflowStepExecutionsByInstance,
  getWorkflowStepExecutionStatistics
};