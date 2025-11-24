const { WorkflowInstanceRepository, WorkflowDefinitionRepository, WorkflowStepExecutionRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Workflow Instance Service
 * Handles business logic for workflow instance operations
 */
class WorkflowInstanceService {
  /**
   * Create a new workflow instance
   * @param {Object} instanceData - Workflow instance data
   * @param {string} userId - User ID creating the instance
   * @returns {Promise<Object>} Created workflow instance
   */
  static async createWorkflowInstance(instanceData, userId) {
    const { workflowDefinitionId, entityId, entityType } = instanceData;

    // Verify workflow definition exists and is active
    const workflowDefRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowDefRepo.findById(workflowDefinitionId);
    if (!workflowDefinition || !workflowDefinition.isActive) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    // TODO: Verify entity exists based on entityType
    // This would require dynamic repository selection based on entityType

    // Create workflow instance
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.create({
      ...instanceData,
      initiatedBy: userId,
      status: 'active',
      progressPercentage: 0,
      startedAt: new Date(),
      lastActivityAt: new Date(),
      workflowData: instanceData.workflowData || {},
      stepStates: {},
      metadata: instanceData.metadata || {}
    });

    return workflowInstance;
  }

  /**
   * Get workflow instances with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Workflow instances and pagination info
   */
  static async getWorkflowInstances(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query based on user role
    let query = {};
    
    // Role-based filtering
    if (userRole === 'tax_preparer') {
      query.initiatedBy = userId;
    }
    // Admin can see all instances

    // Apply additional filters
    if (filters.workflowDefinitionId) query.workflowDefinitionId = filters.workflowDefinitionId;
    if (filters.entityId) query.entityId = filters.entityId;
    if (filters.entityType) query.entityType = filters.entityType;
    if (filters.status) query.status = filters.status;
    if (filters.initiatedBy) query.initiatedBy = filters.initiatedBy;

    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const result = await workflowInstanceRepo.paginate(query, {
      page,
      limit,
      sort: { lastActivityAt: -1 },
      populate: [
        { path: 'workflowDefinitionId', select: 'workflowName workflowVersion workflowType entityType' },
        { path: 'initiatedBy', select: 'firstName lastName email' }
      ]
    });

    return {
      workflowInstances: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get workflow instance by ID
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Workflow instance
   */
  static async getWorkflowInstanceById(workflowInstanceId, userRole, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId, {
      populate: [
        { path: 'workflowDefinitionId', select: 'workflowName workflowVersion workflowType entityType stepDefinitions' },
        { path: 'initiatedBy', select: 'firstName lastName email' }
      ]
    });

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && workflowInstance.initiatedBy._id.toString() !== userId) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    return workflowInstance;
  }

  /**
   * Update workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  static async updateWorkflowInstance(workflowInstanceId, updateData, userRole, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Check if workflow is already completed
    if (workflowInstance.status === 'completed') {
      throw new Error('WORKFLOW_ALREADY_COMPLETED');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && workflowInstance.initiatedBy.toString() !== userId) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Update last activity
    updateData.lastActivityAt = new Date();

    // Update workflow instance
    const updatedWorkflow = await workflowInstanceRepo.update(workflowInstanceId, updateData);
    return updatedWorkflow;
  }

  /**
   * Delete workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteWorkflowInstance(workflowInstanceId, userRole) {
    // Only admin can delete workflow instances
    if (userRole !== 'admin') {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Delete associated step executions
    const stepExecutionRepo = new WorkflowStepExecutionRepository();
    await stepExecutionRepo.deleteByWorkflowInstance(workflowInstanceId);

    // Delete workflow instance
    await workflowInstanceRepo.delete(workflowInstanceId);
    return true;
  }

  /**
   * Advance workflow to next step
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} stepData - Step data
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  static async advanceWorkflow(workflowInstanceId, stepData, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    if (workflowInstance.status === 'completed') {
      throw new Error('WORKFLOW_ALREADY_COMPLETED');
    }

    const { nextStepId, stepOutputData } = stepData;

    // Validate step transition (basic validation)
    // TODO: Implement proper step transition validation based on workflow definition

    // Use the model method to advance to next step
    await workflowInstance.advanceToStep(nextStepId, stepOutputData);

    return workflowInstance;
  }

  /**
   * Complete workflow step
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} stepData - Step completion data
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  static async completeStep(workflowInstanceId, stepData, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    const { stepId, outputData } = stepData;

    // Validate step exists in current workflow state
    if (!workflowInstance.stepStates || !workflowInstance.stepStates[stepId]) {
      throw new Error('STEP_NOT_FOUND');
    }

    // Use the model method to complete step
    await workflowInstance.completeStep(stepId, outputData);

    return workflowInstance;
  }

  /**
   * Pause workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} reason - Pause reason
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  static async pauseWorkflow(workflowInstanceId, reason, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    if (workflowInstance.status === 'completed') {
      throw new Error('WORKFLOW_ALREADY_COMPLETED');
    }

    // Use the model method to pause workflow
    await workflowInstance.pause(reason);

    return workflowInstance;
  }

  /**
   * Resume workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  static async resumeWorkflow(workflowInstanceId, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    if (workflowInstance.status !== 'paused') {
      throw new Error('WORKFLOW_NOT_PAUSED');
    }

    // Use the model method to resume workflow
    await workflowInstance.resume();

    return workflowInstance;
  }

  /**
   * Cancel workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} reason - Cancellation reason
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  static async cancelWorkflow(workflowInstanceId, reason, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    if (workflowInstance.status === 'completed') {
      throw new Error('WORKFLOW_ALREADY_COMPLETED');
    }

    // Use the model method to cancel workflow
    await workflowInstance.cancel(reason);

    return workflowInstance;
  }

  /**
   * Get workflow instance progress
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Progress information
   */
  static async getWorkflowProgress(workflowInstanceId, userRole, userId) {
    const workflowInstance = await this.getWorkflowInstanceById(workflowInstanceId, userRole, userId);
    
    return {
      progressPercentage: workflowInstance.progressPercentage,
      currentStepId: workflowInstance.currentStepId,
      status: workflowInstance.status,
      stepStates: workflowInstance.stepStates,
      startedAt: workflowInstance.startedAt,
      completedAt: workflowInstance.completedAt,
      lastActivityAt: workflowInstance.lastActivityAt,
      duration: workflowInstance.duration,
      errorMessage: workflowInstance.errorMessage
    };
  }

  /**
   * Get workflow instance statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getWorkflowInstanceStatistics(filters, userRole, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.initiatedBy = userId;
    }

    // Apply filters
    if (filters.workflowDefinitionId) baseQuery.workflowDefinitionId = filters.workflowDefinitionId;
    if (filters.entityType) baseQuery.entityType = filters.entityType;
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

    const statistics = await workflowInstanceRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get active workflow instances by entity
   * @param {string} entityId - Entity ID
   * @param {string} entityType - Entity type
   * @returns {Promise<Array>} Active workflow instances
   */
  static async getActiveWorkflowsByEntity(entityId, entityType) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const activeWorkflows = await workflowInstanceRepo.find({
      entityId,
      entityType,
      status: { $in: ['active', 'paused'] }
    }, {
      populate: [
        { path: 'workflowDefinitionId', select: 'workflowName workflowType' }
      ],
      sort: { startedAt: -1 }
    });

    return activeWorkflows;
  }

  /**
   * Complete workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} completionData - Completion data
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Completed workflow instance
   */
  static async completeWorkflow(workflowInstanceId, completionData, userId) {
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId);

    if (!workflowInstance) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Use the model method to complete workflow
    await workflowInstance.complete(completionData);

    return workflowInstance;
  }
}

module.exports = WorkflowInstanceService;