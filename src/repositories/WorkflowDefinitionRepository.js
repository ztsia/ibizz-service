const BaseRepository = require('./BaseRepository');
const WorkflowDefinition = require('../models/WorkflowDefinition');

/**
 * Workflow Definition Repository
 * Handles all database operations for WorkflowDefinition model
 */
class WorkflowDefinitionRepository extends BaseRepository {
  constructor() {
    super(WorkflowDefinition);
  }

  /**
   * Find workflow definition by name
   * @param {string} workflowName - Workflow name
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Workflow definition or null
   */
  async findByName(workflowName, options = {}) {
    try {
      return await this.findOne({ workflowName }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow definition by name: ${error.message}`);
    }
  }

  /**
   * Find workflow definitions by type
   * @param {string} workflowType - Workflow type (tax_filing, document_processing, client_onboarding)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow definitions
   */
  async findByType(workflowType, options = {}) {
    try {
      return await this.find({ workflowType }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow definitions by type: ${error.message}`);
    }
  }

  /**
   * Find workflow definitions by entity type
   * @param {string} entityType - Entity type (corporate, individual, partnership)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow definitions
   */
  async findByEntityType(entityType, options = {}) {
    try {
      return await this.find({ entityType }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow definitions by entity type: ${error.message}`);
    }
  }

  /**
   * Find active workflow definitions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active workflow definitions
   */
  async findActiveWorkflows(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Failed to find active workflow definitions: ${error.message}`);
    }
  }

  /**
   * Find default workflow definitions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of default workflow definitions
   */
  async findDefaultWorkflows(options = {}) {
    try {
      return await this.find({ isDefault: true }, options);
    } catch (error) {
      throw new Error(`Failed to find default workflow definitions: ${error.message}`);
    }
  }

  /**
   * Find workflow definition by type and entity type
   * @param {string} workflowType - Workflow type
   * @param {string} entityType - Entity type
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Workflow definition or null
   */
  async findByTypeAndEntity(workflowType, entityType, options = {}) {
    try {
      return await this.findOne(
        { workflowType, entityType, isActive: true },
        {
          sort: { isDefault: -1, workflowVersion: -1 },
          ...options
        }
      );
    } catch (error) {
      throw new Error(`Failed to find workflow definition by type and entity: ${error.message}`);
    }
  }

  /**
   * Find latest version of a workflow
   * @param {string} workflowName - Workflow name
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Latest workflow definition or null
   */
  async findLatestVersion(workflowName, options = {}) {
    try {
      return await this.findOne(
        { workflowName, isActive: true },
        {
          sort: { workflowVersion: -1 },
          ...options
        }
      );
    } catch (error) {
      throw new Error(`Failed to find latest workflow version: ${error.message}`);
    }
  }

  /**
   * Search workflow definitions
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching workflow definitions
   */
  async searchWorkflows(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { workflowName: regex },
          { description: regex },
          { workflowType: regex },
          { entityType: regex }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to search workflow definitions: ${error.message}`);
    }
  }

  /**
   * Activate workflow definition
   * @param {string} workflowId - Workflow definition ID
   * @returns {Promise<Object>} Updated workflow definition
   */
  async activateWorkflow(workflowId) {
    try {
      return await this.update(workflowId, { isActive: true });
    } catch (error) {
      throw new Error(`Failed to activate workflow definition: ${error.message}`);
    }
  }

  /**
   * Deactivate workflow definition
   * @param {string} workflowId - Workflow definition ID
   * @returns {Promise<Object>} Updated workflow definition
   */
  async deactivateWorkflow(workflowId) {
    try {
      return await this.update(workflowId, { isActive: false });
    } catch (error) {
      throw new Error(`Failed to deactivate workflow definition: ${error.message}`);
    }
  }

  /**
   * Set as default workflow
   * @param {string} workflowId - Workflow definition ID
   * @returns {Promise<Object>} Updated workflow definition
   */
  async setAsDefault(workflowId) {
    try {
      const workflow = await this.findById(workflowId);
      if (!workflow) {
        throw new Error('Workflow definition not found');
      }

      // Unset other default workflows of the same type and entity
      await this.updateMany(
        {
          workflowType: workflow.workflowType,
          entityType: workflow.entityType,
          isDefault: true,
          _id: { $ne: workflowId }
        },
        { isDefault: false }
      );

      return await this.update(workflowId, { isDefault: true });
    } catch (error) {
      throw new Error(`Failed to set as default workflow: ${error.message}`);
    }
  }

  /**
   * Update workflow schema
   * @param {string} workflowId - Workflow definition ID
   * @param {Object} workflowSchema - New workflow schema
   * @returns {Promise<Object>} Updated workflow definition
   */
  async updateWorkflowSchema(workflowId, workflowSchema) {
    try {
      return await this.update(workflowId, { workflowSchema });
    } catch (error) {
      throw new Error(`Failed to update workflow schema: ${error.message}`);
    }
  }

  /**
   * Update step definitions
   * @param {string} workflowId - Workflow definition ID
   * @param {Array} stepDefinitions - New step definitions
   * @returns {Promise<Object>} Updated workflow definition
   */
  async updateStepDefinitions(workflowId, stepDefinitions) {
    try {
      return await this.update(workflowId, { stepDefinitions });
    } catch (error) {
      throw new Error(`Failed to update step definitions: ${error.message}`);
    }
  }

  /**
   * Update validation rules
   * @param {string} workflowId - Workflow definition ID
   * @param {Object} validationRules - New validation rules
   * @returns {Promise<Object>} Updated workflow definition
   */
  async updateValidationRules(workflowId, validationRules) {
    try {
      return await this.update(workflowId, { validationRules });
    } catch (error) {
      throw new Error(`Failed to update validation rules: ${error.message}`);
    }
  }

  /**
   * Get workflow statistics
   * @returns {Promise<Object>} Workflow statistics
   */
  async getWorkflowStats() {
    try {
      const stats = await this.aggregate([
        {
          $group: {
            _id: null,
            totalWorkflows: { $sum: 1 },
            activeWorkflows: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            defaultWorkflows: {
              $sum: { $cond: [{ $eq: ['$isDefault', true] }, 1, 0] }
            }
          }
        }
      ]);

      const typeStats = await this.aggregate([
        {
          $group: {
            _id: '$workflowType',
            count: { $sum: 1 },
            activeCount: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        }
      ]);

      const entityStats = await this.aggregate([
        {
          $group: {
            _id: '$entityType',
            count: { $sum: 1 },
            activeCount: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        }
      ]);

      return {
        summary: stats[0] || {
          totalWorkflows: 0,
          activeWorkflows: 0,
          defaultWorkflows: 0
        },
        typeDistribution: typeStats,
        entityDistribution: entityStats
      };
    } catch (error) {
      throw new Error(`Failed to get workflow statistics: ${error.message}`);
    }
  }

  /**
   * Get workflow usage statistics
   * @param {string} workflowId - Workflow definition ID
   * @returns {Promise<Object>} Workflow usage statistics
   */
  async getWorkflowUsageStats(workflowId) {
    try {
      const WorkflowInstance = require('../models/WorkflowInstance');
      
      const usageStats = await WorkflowInstance.aggregate([
        { $match: { workflowDefinitionId: workflowId } },
        {
          $group: {
            _id: null,
            totalInstances: { $sum: 1 },
            activeInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
            },
            completedInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            cancelledInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
            },
            errorInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] }
            },
            avgProgress: { $avg: '$progressPercentage' },
            firstUsed: { $min: '$createdAt' },
            lastUsed: { $max: '$createdAt' }
          }
        }
      ]);

      return usageStats[0] || {
        totalInstances: 0,
        activeInstances: 0,
        completedInstances: 0,
        cancelledInstances: 0,
        errorInstances: 0,
        avgProgress: 0,
        firstUsed: null,
        lastUsed: null
      };
    } catch (error) {
      throw new Error(`Failed to get workflow usage statistics: ${error.message}`);
    }
  }

  /**
   * Clone workflow definition
   * @param {string} sourceWorkflowId - Source workflow definition ID
   * @param {Object} updates - Updates to apply to cloned workflow
   * @returns {Promise<Object>} Cloned workflow definition
   */
  async cloneWorkflow(sourceWorkflowId, updates = {}) {
    try {
      const sourceWorkflow = await this.findById(sourceWorkflowId);
      if (!sourceWorkflow) {
        throw new Error('Source workflow definition not found');
      }

      const clonedWorkflowData = {
        workflowName: updates.workflowName || `${sourceWorkflow.workflowName}_copy`,
        workflowVersion: updates.workflowVersion || '1.0',
        description: updates.description || sourceWorkflow.description,
        workflowType: sourceWorkflow.workflowType,
        entityType: sourceWorkflow.entityType,
        workflowSchema: sourceWorkflow.workflowSchema,
        stepDefinitions: sourceWorkflow.stepDefinitions,
        transitionRules: sourceWorkflow.transitionRules,
        validationRules: sourceWorkflow.validationRules,
        isActive: false, // Start as inactive
        isDefault: false, // Not default by default
        ...updates
      };

      return await this.create(clonedWorkflowData);
    } catch (error) {
      throw new Error(`Failed to clone workflow definition: ${error.message}`);
    }
  }

  /**
   * Get workflows with their step counts
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflows with step counts
   */
  async getWorkflowsWithStepCounts(options = {}) {
    try {
      return await this.aggregate([
        { $match: options.match || {} },
        {
          $lookup: {
            from: 'workflowstepdefinitions',
            localField: '_id',
            foreignField: 'workflowDefinitionId',
            as: 'steps'
          }
        },
        {
          $project: {
            workflowName: 1,
            workflowVersion: 1,
            workflowType: 1,
            entityType: 1,
            isActive: 1,
            isDefault: 1,
            stepCount: { $size: '$steps' },
            manualStepCount: {
              $size: {
                $filter: {
                  input: '$steps',
                  cond: { $eq: ['$$this.stepType', 'manual'] }
                }
              }
            },
            automatedStepCount: {
              $size: {
                $filter: {
                  input: '$steps',
                  cond: { $eq: ['$$this.stepType', 'automated'] }
                }
              }
            }
          }
        },
        { $sort: { workflowName: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get workflows with step counts: ${error.message}`);
    }
  }

  /**
   * Validate workflow definition
   * @param {string} workflowId - Workflow definition ID
   * @returns {Promise<Object>} Validation result
   */
  async validateWorkflow(workflowId) {
    try {
      const workflow = await this.findById(workflowId);
      if (!workflow) {
        throw new Error('Workflow definition not found');
      }

      const errors = [];
      const warnings = [];

      // Validate required fields
      if (!workflow.workflowName) errors.push('Workflow name is required');
      if (!workflow.workflowType) errors.push('Workflow type is required');
      if (!workflow.entityType) errors.push('Entity type is required');

      // Validate step definitions
      if (!workflow.stepDefinitions || workflow.stepDefinitions.length === 0) {
        warnings.push('No step definitions found');
      }

      // Validate workflow schema
      if (!workflow.workflowSchema) {
        warnings.push('No workflow schema defined');
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };
    } catch (error) {
      throw new Error(`Failed to validate workflow definition: ${error.message}`);
    }
  }
}

module.exports = WorkflowDefinitionRepository;