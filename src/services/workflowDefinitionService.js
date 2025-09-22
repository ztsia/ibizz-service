const { WorkflowDefinitionRepository, WorkflowStepDefinitionRepository, WorkflowInstanceRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Workflow Definition Service
 * Handles business logic for workflow definition operations
 */
class WorkflowDefinitionService {
  /**
   * Create a new workflow definition
   * @param {Object} workflowData - Workflow definition data
   * @param {string} userId - User ID creating the workflow
   * @returns {Promise<Object>} Created workflow definition
   */
  static async createWorkflowDefinition(workflowData, userId) {
    const { workflowName, workflowVersion } = workflowData;

    // Check if workflow with same name already exists
    const workflowRepo = new WorkflowDefinitionRepository();
    const existingWorkflow = await workflowRepo.findByName(workflowName);
    if (existingWorkflow) {
      throw new Error('WORKFLOW_NAME_EXISTS');
    }

    // Create workflow definition
    const workflowDefinition = await workflowRepo.create({
      ...workflowData,
      workflowVersion: workflowVersion || '1.0.0',
      isActive: true,
      isDefault: false
    });

    return workflowDefinition;
  }

  /**
   * Get workflow definitions with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @returns {Promise<Object>} Workflow definitions and pagination info
   */
  static async getWorkflowDefinitions(filters, pagination) {
    const { page, limit } = pagination;
    
    // Build query
    let query = {};
    
    if (filters.workflowType) query.workflowType = filters.workflowType;
    if (filters.entityType) query.entityType = filters.entityType;
    if (filters.isActive !== undefined) query.isActive = filters.isActive === 'true';
    
    if (filters.search) {
      query.$or = [
        { workflowName: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } }
      ];
    }

    const workflowRepo = new WorkflowDefinitionRepository();
    const result = await workflowRepo.paginate(query, {
      page,
      limit,
      sort: { createdAt: -1 }
    });

    return {
      workflowDefinitions: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get workflow definition by ID
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object>} Workflow definition
   */
  static async getWorkflowDefinitionById(workflowDefinitionId) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findById(workflowDefinitionId);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    return workflowDefinition;
  }

  /**
   * Update workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Updated workflow definition
   */
  static async updateWorkflowDefinition(workflowDefinitionId, updateData) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findById(workflowDefinitionId);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    // Check if workflow is currently in use
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const activeInstances = await workflowInstanceRepo.findActiveByDefinition(workflowDefinitionId);
    if (activeInstances.length > 0) {
      throw new Error('WORKFLOW_IN_USE');
    }

    // Update workflow definition
    const updatedWorkflow = await workflowRepo.update(workflowDefinitionId, updateData);
    return updatedWorkflow;
  }

  /**
   * Delete workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<boolean>} Success status
   */
  static async deleteWorkflowDefinition(workflowDefinitionId) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findById(workflowDefinitionId);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    // Check if workflow is currently in use
    const workflowInstanceRepo = new WorkflowInstanceRepository();
    const instances = await workflowInstanceRepo.findByDefinition(workflowDefinitionId);
    if (instances.length > 0) {
      throw new Error('WORKFLOW_IN_USE');
    }

    // Delete associated step definitions
    const stepRepo = new WorkflowStepDefinitionRepository();
    await stepRepo.deleteByWorkflowDefinition(workflowDefinitionId);

    // Delete workflow definition
    await workflowRepo.delete(workflowDefinitionId);
    return true;
  }

  /**
   * Activate workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object>} Updated workflow definition
   */
  static async activateWorkflowDefinition(workflowDefinitionId) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findById(workflowDefinitionId);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    const updatedWorkflow = await workflowRepo.update(workflowDefinitionId, { isActive: true });
    return updatedWorkflow;
  }

  /**
   * Deactivate workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object>} Updated workflow definition
   */
  static async deactivateWorkflowDefinition(workflowDefinitionId) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findById(workflowDefinitionId);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    const updatedWorkflow = await workflowRepo.update(workflowDefinitionId, { isActive: false });
    return updatedWorkflow;
  }

  /**
   * Get workflow definition steps
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Array>} Workflow steps
   */
  static async getWorkflowDefinitionSteps(workflowDefinitionId) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findById(workflowDefinitionId);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    const stepRepo = new WorkflowStepDefinitionRepository();
    const steps = await stepRepo.findByWorkflowDefinition(workflowDefinitionId, {
      sort: { stepOrder: 1 }
    });

    return steps;
  }

  /**
   * Clone workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID to clone
   * @param {string} newName - New workflow name
   * @param {string} userId - User ID creating the clone
   * @returns {Promise<Object>} Cloned workflow definition
   */
  static async cloneWorkflowDefinition(workflowDefinitionId, newName, userId) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const originalWorkflow = await workflowRepo.findById(workflowDefinitionId);

    if (!originalWorkflow) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    // Check if new name already exists
    const existingWorkflow = await workflowRepo.findByName(newName);
    if (existingWorkflow) {
      throw new Error('WORKFLOW_NAME_EXISTS');
    }

    // Clone workflow definition
    const clonedWorkflowData = {
      workflowName: newName,
      workflowVersion: '1.0.0',
      description: `Cloned from ${originalWorkflow.workflowName}`,
      workflowType: originalWorkflow.workflowType,
      entityType: originalWorkflow.entityType,
      workflowSchema: originalWorkflow.workflowSchema,
      stepDefinitions: originalWorkflow.stepDefinitions,
      transitionRules: originalWorkflow.transitionRules,
      validationRules: originalWorkflow.validationRules,
      isActive: false,
      isDefault: false
    };

    const clonedWorkflow = await workflowRepo.create(clonedWorkflowData);

    // Clone step definitions
    const stepRepo = new WorkflowStepDefinitionRepository();
    const originalSteps = await stepRepo.findByWorkflowDefinition(workflowDefinitionId);
    
    for (const step of originalSteps) {
      const clonedStepData = {
        workflowDefinitionId: clonedWorkflow._id,
        stepId: step.stepId,
        stepName: step.stepName,
        stepDescription: step.stepDescription,
        stepType: step.stepType,
        stepOrder: step.stepOrder,
        requiredInputs: step.requiredInputs,
        expectedOutputs: step.expectedOutputs,
        validationCriteria: step.validationCriteria,
        automationConfig: step.automationConfig,
        allowedTransitions: step.allowedTransitions,
        isOptional: step.isOptional,
        isParallel: step.isParallel,
        estimatedDuration: step.estimatedDuration,
        uiConfig: step.uiConfig
      };
      
      await stepRepo.create(clonedStepData);
    }

    return clonedWorkflow;
  }

  /**
   * Get workflow definition statistics
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Statistics
   */
  static async getWorkflowDefinitionStatistics(filters) {
    const workflowRepo = new WorkflowDefinitionRepository();
    
    // Build base query
    let baseQuery = {};
    if (filters.workflowType) baseQuery.workflowType = filters.workflowType;
    if (filters.entityType) baseQuery.entityType = filters.entityType;

    const statistics = await workflowRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get workflow definition by name
   * @param {string} workflowName - Workflow name
   * @returns {Promise<Object>} Workflow definition
   */
  static async getWorkflowDefinitionByName(workflowName) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const workflowDefinition = await workflowRepo.findByName(workflowName);

    if (!workflowDefinition) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    return workflowDefinition;
  }

  /**
   * Get active workflow definitions by type
   * @param {string} workflowType - Workflow type
   * @param {string} entityType - Entity type
   * @returns {Promise<Array>} Active workflow definitions
   */
  static async getActiveWorkflowDefinitions(workflowType, entityType) {
    const workflowRepo = new WorkflowDefinitionRepository();
    const query = {
      isActive: true,
      ...(workflowType && { workflowType }),
      ...(entityType && { entityType })
    };

    const workflowDefinitions = await workflowRepo.find(query, {
      sort: { workflowName: 1 }
    });

    return workflowDefinitions;
  }

  /**
   * Set default workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {string} workflowType - Workflow type
   * @param {string} entityType - Entity type
   * @returns {Promise<Object>} Updated workflow definition
   */
  static async setDefaultWorkflowDefinition(workflowDefinitionId, workflowType, entityType) {
    const workflowRepo = new WorkflowDefinitionRepository();
    
    // Remove default flag from other workflows of same type
    await workflowRepo.updateMany(
      { workflowType, entityType, isDefault: true },
      { isDefault: false }
    );

    // Set new default
    const updatedWorkflow = await workflowRepo.update(workflowDefinitionId, {
      isDefault: true,
      isActive: true
    });

    if (!updatedWorkflow) {
      throw new Error('WORKFLOW_DEFINITION_NOT_FOUND');
    }

    return updatedWorkflow;
  }
}

module.exports = WorkflowDefinitionService;