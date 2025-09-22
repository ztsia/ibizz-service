const WorkflowDefinitionService = require('../services/workflowDefinitionService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Create new workflow definition
 * @route   POST /api/workflow-definitions
 * @access  Private/Admin
 */
const createWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const workflowDefinition = await WorkflowDefinitionService.createWorkflowDefinition(req.body, req.user.id);
    return ApiResponse.created(res, workflowDefinition, 'Workflow definition created successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_NAME_EXISTS') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, 'Workflow definition with this name already exists');
    }
    throw error;
  }
});

/**
 * @desc    Get all workflow definitions
 * @route   GET /api/workflow-definitions
 * @access  Private
 */
const getWorkflowDefinitions = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    workflowType: req.query.workflowType,
    entityType: req.query.entityType,
    isActive: req.query.isActive,
    search: req.query.search
  };

  const pagination = { page, limit };

  const result = await WorkflowDefinitionService.getWorkflowDefinitions(filters, pagination);
  
  return ApiResponse.paginated(res, result.workflowDefinitions, result.pagination, 'Workflow definitions retrieved successfully');
});

/**
 * @desc    Get single workflow definition
 * @route   GET /api/workflow-definitions/:id
 * @access  Private
 */
const getWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowDefinition = await WorkflowDefinitionService.getWorkflowDefinitionById(req.params.id);
    return ApiResponse.success(res, workflowDefinition, 'Workflow definition retrieved successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Update workflow definition
 * @route   PUT /api/workflow-definitions/:id
 * @access  Private/Admin
 */
const updateWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const workflowDefinition = await WorkflowDefinitionService.updateWorkflowDefinition(req.params.id, req.body);
    return ApiResponse.success(res, workflowDefinition, 'Workflow definition updated successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    if (error.message === 'WORKFLOW_IN_USE') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot update workflow definition that is currently in use');
    }
    throw error;
  }
});

/**
 * @desc    Delete workflow definition
 * @route   DELETE /api/workflow-definitions/:id
 * @access  Private/Admin
 */
const deleteWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await WorkflowDefinitionService.deleteWorkflowDefinition(req.params.id);
    return ApiResponse.success(res, null, 'Workflow definition deleted successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    if (error.message === 'WORKFLOW_IN_USE') {
      return ApiResponse.error(res, ERROR_CODES.INVALID_OPERATION, 'Cannot delete workflow definition that is currently in use');
    }
    throw error;
  }
});

/**
 * @desc    Activate workflow definition
 * @route   POST /api/workflow-definitions/:id/activate
 * @access  Private/Admin
 */
const activateWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowDefinition = await WorkflowDefinitionService.activateWorkflowDefinition(req.params.id);
    return ApiResponse.success(res, workflowDefinition, 'Workflow definition activated successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Deactivate workflow definition
 * @route   POST /api/workflow-definitions/:id/deactivate
 * @access  Private/Admin
 */
const deactivateWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const workflowDefinition = await WorkflowDefinitionService.deactivateWorkflowDefinition(req.params.id);
    return ApiResponse.success(res, workflowDefinition, 'Workflow definition deactivated successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow definition steps
 * @route   GET /api/workflow-definitions/:id/steps
 * @access  Private
 */
const getWorkflowDefinitionSteps = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const steps = await WorkflowDefinitionService.getWorkflowDefinitionSteps(req.params.id);
    return ApiResponse.success(res, steps, 'Workflow definition steps retrieved successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    throw error;
  }
});

/**
 * @desc    Clone workflow definition
 * @route   POST /api/workflow-definitions/:id/clone
 * @access  Private/Admin
 */
const cloneWorkflowDefinition = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const clonedWorkflow = await WorkflowDefinitionService.cloneWorkflowDefinition(req.params.id, req.body.newName, req.user.id);
    return ApiResponse.created(res, clonedWorkflow, 'Workflow definition cloned successfully');
  } catch (error) {
    if (error.message === 'WORKFLOW_DEFINITION_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Workflow definition not found');
    }
    if (error.message === 'WORKFLOW_NAME_EXISTS') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, 'Workflow definition with this name already exists');
    }
    throw error;
  }
});

/**
 * @desc    Get workflow definitions by type
 * @route   GET /api/workflow-definitions/type/:workflowType
 * @access  Private
 */
const getWorkflowDefinitionsByType = ApiResponse.asyncHandler(async (req, res, next) => {
  const { workflowType } = req.params;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    workflowType,
    entityType: req.query.entityType,
    isActive: req.query.isActive
  };

  const pagination = { page, limit };

  try {
    const result = await WorkflowDefinitionService.getWorkflowDefinitions(filters, pagination);
    return ApiResponse.paginated(res, result.workflowDefinitions, result.pagination, 'Workflow definitions retrieved successfully');
  } catch (error) {
    throw error;
  }
});

/**
 * @desc    Get workflow definition statistics
 * @route   GET /api/workflow-definitions/statistics
 * @access  Private/Admin
 */
const getWorkflowDefinitionStatistics = ApiResponse.asyncHandler(async (req, res, next) => {
  const filters = {
    workflowType: req.query.workflowType,
    entityType: req.query.entityType
  };

  try {
    const statistics = await WorkflowDefinitionService.getWorkflowDefinitionStatistics(filters);
    return ApiResponse.success(res, statistics, 'Workflow definition statistics retrieved successfully');
  } catch (error) {
    throw error;
  }
});

module.exports = {
  createWorkflowDefinition,
  getWorkflowDefinitions,
  getWorkflowDefinition,
  updateWorkflowDefinition,
  deleteWorkflowDefinition,
  getWorkflowDefinitionsByType,
  activateWorkflowDefinition,
  deactivateWorkflowDefinition,
  getWorkflowDefinitionSteps,
  cloneWorkflowDefinition,
  getWorkflowDefinitionStatistics
};