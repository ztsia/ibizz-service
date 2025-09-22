const { WorkflowStepExecutionRepository, WorkflowInstanceRepository, UserRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Workflow Step Execution Service
 * Handles business logic for workflow step execution operations
 */
class WorkflowStepExecutionService {
  /**
   * Create a new workflow step execution
   * @param {Object} stepData - Step execution data
   * @param {string} userId - User ID creating the step
   * @returns {Promise<Object>} Created step execution
   */
  static async createStepExecution(stepData, userId) {
    const { workflowInstanceId, stepId, stepName, stepType, assignedTo, inputData, executionOrder, metadata } = stepData;

    // Verify workflow instance exists
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);
    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Check if step execution already exists for this workflow and step
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const existingStep = await stepExecutionRepo.findByWorkflowAndStep(workflowInstanceId, stepId);
    if (existingStep) {
      throw new Error('STEP_ALREADY_EXISTS');
    }

    // Verify assigned user exists if provided
    if (assignedTo) {
      const userRepo = new UserRepository();
      const assignedUser = await userRepo.findById(assignedTo);
      if (!assignedUser) {
        throw new Error('ASSIGNED_USER_NOT_FOUND');
      }
    }

    // Create step execution
    const stepExecution = await stepExecutionRepo.create({
      workflowInstanceId,
      stepId,
      stepName,
      stepType,
      status: 'pending',
      assignedTo: assignedTo || null,
      inputData: inputData || {},
      outputData: {},
      executionOrder: executionOrder || 0,
      startedAt: null,
      completedAt: null,
      duration: null,
      errorMessage: null,
      retryCount: 0,
      metadata: metadata || {},
      createdBy: userId
    });

    return stepExecution;
  }

  /**
   * Get step executions with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Step executions and pagination info
   */
  static async getStepExecutions(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query based on user role
    let query = {};
    
    // Role-based filtering
    if (userRole === 'tax_preparer') {
      // Tax preparers can only see steps assigned to them or from their workflows
      query.$or = [
        { assignedTo: userId },
        { createdBy: userId }
      ];
    }
    // Admin can see all step executions

    // Apply additional filters
    if (filters.workflowInstanceId) query.workflowInstanceId = filters.workflowInstanceId;
    if (filters.stepId) query.stepId = filters.stepId;
    if (filters.status) query.status = filters.status;
    if (filters.assignedTo) query.assignedTo = filters.assignedTo;

    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const result = await stepExecutionRepo.paginate(query, {
      page,
      limit,
      sort: { executionOrder: 1, createdAt: -1 },
      populate: [
        { path: 'workflowInstanceId', select: 'workflowDefinitionId entityId entityType status' },
        { path: 'assignedTo', select: 'firstName lastName email' },
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    return {
      stepExecutions: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get step execution by ID
   * @param {string} stepExecutionId - Step execution ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Step execution
   */
  static async getStepExecutionById(stepExecutionId, userRole, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId, {
      populate: [
        { path: 'workflowInstanceId', select: 'workflowDefinitionId entityId entityType status' },
        { path: 'assignedTo', select: 'firstName lastName email' },
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer') {
      const hasAccess = stepExecution.assignedTo && stepExecution.assignedTo._id.toString() === userId ||
                       stepExecution.createdBy && stepExecution.createdBy._id.toString() === userId;
      if (!hasAccess) {
        throw new Error('STEP_EXECUTION_NOT_FOUND');
      }
    }

    return stepExecution;
  }

  /**
   * Update step execution
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated step execution
   */
  static async updateStepExecution(stepExecutionId, updateData, userRole, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    // Check if step is already completed
    if (stepExecution.status === 'completed') {
      throw new Error('STEP_ALREADY_COMPLETED');
    }

    // Check access permissions
    if (userRole === 'tax_preparer') {
      const hasAccess = stepExecution.assignedTo && stepExecution.assignedTo.toString() === userId ||
                       stepExecution.createdBy && stepExecution.createdBy.toString() === userId;
      if (!hasAccess) {
        throw new Error('STEP_EXECUTION_NOT_FOUND');
      }
    }

    // Verify assigned user exists if being updated
    if (updateData.assignedTo) {
      const userRepo = new UserRepository();
      const assignedUser = await userRepo.findById(updateData.assignedTo);
      if (!assignedUser) {
        throw new Error('ASSIGNED_USER_NOT_FOUND');
      }
    }

    // Update step execution
    const updatedStep = await stepExecutionRepo.update(stepExecutionId, updateData);
    return updatedStep;
  }

  /**
   * Delete step execution
   * @param {string} stepExecutionId - Step execution ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteStepExecution(stepExecutionId, userRole) {
    // Only admin can delete step executions
    if (userRole !== 'admin') {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    // Delete step execution
    await stepExecutionRepo.delete(stepExecutionId);
    return true;
  }

  /**
   * Start step execution
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} inputData - Input data for execution
   * @param {string} userId - User ID starting the step
   * @returns {Promise<Object>} Updated step execution
   */
  static async startStepExecution(stepExecutionId, inputData, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    if (stepExecution.status !== 'pending') {
      throw new Error('STEP_ALREADY_STARTED');
    }

    // Use the model method to start step
    await stepExecution.start(inputData);

    return stepExecution;
  }

  /**
   * Complete step execution
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} outputData - Output data from execution
   * @param {string} notes - Completion notes
   * @param {string} userId - User ID completing the step
   * @returns {Promise<Object>} Updated step execution
   */
  static async completeStepExecution(stepExecutionId, outputData, notes, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    if (stepExecution.status !== 'in_progress') {
      throw new Error('STEP_NOT_IN_PROGRESS');
    }

    // Use the model method to complete step
    await stepExecution.complete(outputData, notes);

    return stepExecution;
  }

  /**
   * Mark step execution as failed
   * @param {string} stepExecutionId - Step execution ID
   * @param {string} errorMessage - Error message
   * @param {boolean} canRetry - Whether step can be retried
   * @param {string} userId - User ID marking the step as failed
   * @returns {Promise<Object>} Updated step execution
   */
  static async failStepExecution(stepExecutionId, errorMessage, canRetry, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    // Use the model method to fail step
    await stepExecution.fail(errorMessage, canRetry);

    return stepExecution;
  }

  /**
   * Retry failed step execution
   * @param {string} stepExecutionId - Step execution ID
   * @param {string} userId - User ID retrying the step
   * @returns {Promise<Object>} Updated step execution
   */
  static async retryStepExecution(stepExecutionId, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    if (stepExecution.status !== 'failed') {
      throw new Error('STEP_NOT_FAILED');
    }

    // Check retry limit (assuming max 3 retries)
    if (stepExecution.retryCount >= 3) {
      throw new Error('MAX_RETRIES_EXCEEDED');
    }

    // Use the model method to retry step
    await stepExecution.retry();

    return stepExecution;
  }

  /**
   * Get step executions by workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Step executions
   */
  static async getStepExecutionsByWorkflow(workflowInstanceId, userRole, userId) {
    // Verify workflow instance exists and user has access
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);
    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && workflowInstance.initiatedBy.toString() !== userId) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecutions = await stepExecutionRepo.find(
      { workflowInstanceId },
      {
        sort: { executionOrder: 1, createdAt: 1 },
        populate: [
          { path: 'assignedTo', select: 'firstName lastName email' },
          { path: 'createdBy', select: 'firstName lastName email' }
        ]
      }
    );

    return stepExecutions;
  }

  /**
   * Get step execution statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getStepExecutionStatistics(filters, userRole, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.$or = [
        { assignedTo: userId },
        { createdBy: userId }
      ];
    }

    // Apply filters
    if (filters.workflowInstanceId) baseQuery.workflowInstanceId = filters.workflowInstanceId;
    if (filters.stepType) baseQuery.stepType = filters.stepType;
    if (filters.status) baseQuery.status = filters.status;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.startedAt = {};
      if (filters.dateRange.start) {
        baseQuery.startedAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.startedAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const statistics = await stepExecutionRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get pending step executions for user
   * @param {string} userId - User ID
   * @param {Object} pagination - Pagination options
   * @returns {Promise<Object>} Pending step executions
   */
  static async getPendingStepsForUser(userId, pagination) {
    const { page, limit } = pagination;
    
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const result = await stepExecutionRepo.paginate(
      {
        assignedTo: userId,
        status: 'pending'
      },
      {
        page,
        limit,
        sort: { executionOrder: 1, createdAt: 1 },
        populate: [
          { 
            path: 'workflowInstanceId', 
            select: 'workflowDefinitionId entityId entityType status',
            populate: {
              path: 'workflowDefinitionId',
              select: 'workflowName workflowType'
            }
          }
        ]
      }
    );

    return {
      pendingSteps: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Skip step execution
   * @param {string} stepExecutionId - Step execution ID
   * @param {string} reason - Skip reason
   * @param {string} userId - User ID skipping the step
   * @returns {Promise<Object>} Updated step execution
   */
  static async skipStepExecution(stepExecutionId, reason, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    if (stepExecution.status === 'completed' || stepExecution.status === 'skipped') {
      throw new Error('STEP_ALREADY_COMPLETED');
    }

    // Use the model method to skip step
    await stepExecution.skip(reason);

    return stepExecution;
  }

  /**
   * Assign step execution to user
   * @param {string} stepExecutionId - Step execution ID
   * @param {string} assignedToUserId - User ID to assign to
   * @param {string} userId - User ID making the assignment
   * @returns {Promise<Object>} Updated step execution
   */
  static async assignStepExecution(stepExecutionId, assignedToUserId, userId) {
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const stepExecution = await stepExecutionRepo.findById(stepExecutionId);

    if (!stepExecution) {
      throw new Error('STEP_EXECUTION_NOT_FOUND');
    }

    // Verify assigned user exists
    const userRepo = new UserRepository();
    const assignedUser = await userRepo.findById(assignedToUserId);
    if (!assignedUser) {
      throw new Error('ASSIGNED_USER_NOT_FOUND');
    }

    // Update assignment
    const updatedStep = await stepExecutionRepo.update(stepExecutionId, {
      assignedTo: assignedToUserId
    });

    return updatedStep;
  }

  /**
   * Get step execution history for workflow
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Step execution history
   */
  static async getStepExecutionHistory(workflowInstanceId, userRole, userId) {
    // Verify workflow instance exists and user has access
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);
    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && workflowInstance.initiatedBy.toString() !== userId) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    const history = await stepExecutionRepo.find(
      { workflowInstanceId },
      {
        sort: { completedAt: -1, startedAt: -1 },
        populate: [
          { path: 'assignedTo', select: 'firstName lastName email' },
          { path: 'createdBy', select: 'firstName lastName email' }
        ]
      }
    );

    return history;
  }
}

module.exports = WorkflowStepExecutionService;