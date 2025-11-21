const BaseRepository = require('./BaseRepository');
const WorkflowStepDefinition = require('../models/WorkflowStepDefinition');

/**
 * Workflow Step Definition Repository
 * Handles all database operations for WorkflowStepDefinition model
 */
class WorkflowStepDefinitionRepository extends BaseRepository {
  constructor() {
    super(WorkflowStepDefinition);
  }

  /**
   * Find workflow step definitions by workflow definition ID
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step definitions
   */
  async findByWorkflowDefinitionId(workflowDefinitionId, options = {}) {
    try {
      return await this.find({ workflowDefinitionId }, {
        sort: { stepOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow step definitions by workflow definition ID: ${error.message}`);
    }
  }

  /**
   * Find workflow step definition by step ID
   * @param {string} stepId - Step ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Workflow step definition or null
   */
  async findByStepId(stepId, options = {}) {
    try {
      return await this.findOne({ stepId }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step definition by step ID: ${error.message}`);
    }
  }

  /**
   * Find workflow step definitions by step type
   * @param {string} stepType - Step type (manual, automated, ai_assisted, approval, validation)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step definitions
   */
  async findByStepType(stepType, options = {}) {
    try {
      return await this.find({ stepType }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step definitions by step type: ${error.message}`);
    }
  }

  /**
   * Find optional workflow step definitions
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of optional workflow step definitions
   */
  async findOptionalSteps(workflowDefinitionId, options = {}) {
    try {
      return await this.find({
        workflowDefinitionId,
        isOptional: true
      }, {
        sort: { stepOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find optional workflow step definitions: ${error.message}`);
    }
  }

  /**
   * Find parallel workflow step definitions
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of parallel workflow step definitions
   */
  async findParallelSteps(workflowDefinitionId, options = {}) {
    try {
      return await this.find({
        workflowDefinitionId,
        isParallel: true
      }, {
        sort: { stepOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find parallel workflow step definitions: ${error.message}`);
    }
  }

  /**
   * Find workflow step definitions by estimated duration range
   * @param {number} minDuration - Minimum estimated duration in minutes
   * @param {number} maxDuration - Maximum estimated duration in minutes
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step definitions
   */
  async findByEstimatedDurationRange(minDuration, maxDuration, options = {}) {
    try {
      return await this.find({
        estimatedDuration: {
          $gte: minDuration,
          $lte: maxDuration
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step definitions by estimated duration range: ${error.message}`);
    }
  }

  /**
   * Get next step definitions
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {string} currentStepId - Current step ID
   * @returns {Promise<Array>} Array of next possible step definitions
   */
  async getNextStepDefinitions(workflowDefinitionId, currentStepId) {
    try {
      const currentStep = await this.findOne({
        workflowDefinitionId,
        stepId: currentStepId
      });
      
      if (!currentStep || !currentStep.allowedTransitions) {
        return [];
      }
      
      return await this.find({
        workflowDefinitionId,
        stepId: { $in: currentStep.allowedTransitions }
      }, {
        sort: { stepOrder: 1 }
      });
    } catch (error) {
      throw new Error(`Failed to get next step definitions: ${error.message}`);
    }
  }

  /**
   * Get first step definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object|null>} First step definition or null
   */
  async getFirstStepDefinition(workflowDefinitionId) {
    try {
      return await this.findOne(
        { workflowDefinitionId },
        { sort: { stepOrder: 1 } }
      );
    } catch (error) {
      throw new Error(`Failed to get first step definition: ${error.message}`);
    }
  }

  /**
   * Get last step definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object|null>} Last step definition or null
   */
  async getLastStepDefinition(workflowDefinitionId) {
    try {
      return await this.findOne(
        { workflowDefinitionId },
        { sort: { stepOrder: -1 } }
      );
    } catch (error) {
      throw new Error(`Failed to get last step definition: ${error.message}`);
    }
  }

  /**
   * Find workflow step definitions requiring specific inputs
   * @param {Array} requiredInputs - Array of required input names
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step definitions
   */
  async findByRequiredInputs(requiredInputs, options = {}) {
    try {
      return await this.find({
        requiredInputs: { $in: requiredInputs }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step definitions by required inputs: ${error.message}`);
    }
  }

  /**
   * Find automated workflow step definitions
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of automated workflow step definitions
   */
  async findAutomatedSteps(workflowDefinitionId, options = {}) {
    try {
      return await this.find({
        workflowDefinitionId,
        stepType: { $in: ['automated', 'ai_assisted'] }
      }, {
        sort: { stepOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find automated workflow step definitions: ${error.message}`);
    }
  }

  /**
   * Find manual workflow step definitions
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of manual workflow step definitions
   */
  async findManualSteps(workflowDefinitionId, options = {}) {
    try {
      return await this.find({
        workflowDefinitionId,
        stepType: 'manual'
      }, {
        sort: { stepOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find manual workflow step definitions: ${error.message}`);
    }
  }

  /**
   * Get workflow step definition statistics
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object>} Workflow step definition statistics
   */
  async getStepDefinitionStatistics(workflowDefinitionId) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            workflowDefinitionId: mongoose.Types.ObjectId(workflowDefinitionId)
          }
        },
        {
          $group: {
            _id: null,
            totalSteps: { $sum: 1 },
            manualSteps: {
              $sum: { $cond: [{ $eq: ['$stepType', 'manual'] }, 1, 0] }
            },
            automatedSteps: {
              $sum: { $cond: [{ $eq: ['$stepType', 'automated'] }, 1, 0] }
            },
            aiAssistedSteps: {
              $sum: { $cond: [{ $eq: ['$stepType', 'ai_assisted'] }, 1, 0] }
            },
            approvalSteps: {
              $sum: { $cond: [{ $eq: ['$stepType', 'approval'] }, 1, 0] }
            },
            validationSteps: {
              $sum: { $cond: [{ $eq: ['$stepType', 'validation'] }, 1, 0] }
            },
            optionalSteps: {
              $sum: { $cond: ['$isOptional', 1, 0] }
            },
            parallelSteps: {
              $sum: { $cond: ['$isParallel', 1, 0] }
            },
            totalEstimatedDuration: { $sum: '$estimatedDuration' },
            averageEstimatedDuration: { $avg: '$estimatedDuration' }
          }
        }
      ]);
      
      return result[0] || {
        totalSteps: 0,
        manualSteps: 0,
        automatedSteps: 0,
        aiAssistedSteps: 0,
        approvalSteps: 0,
        validationSteps: 0,
        optionalSteps: 0,
        parallelSteps: 0,
        totalEstimatedDuration: 0,
        averageEstimatedDuration: 0
      };
    } catch (error) {
      throw new Error(`Failed to get step definition statistics: ${error.message}`);
    }
  }

  /**
   * Validate step transitions
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @returns {Promise<Object>} Validation result
   */
  async validateStepTransitions(workflowDefinitionId) {
    try {
      const steps = await this.findByWorkflowDefinitionId(workflowDefinitionId);
      const stepIds = steps.map(step => step.stepId);
      const errors = [];
      
      for (const step of steps) {
        if (step.allowedTransitions) {
          for (const transitionId of step.allowedTransitions) {
            if (!stepIds.includes(transitionId)) {
              errors.push({
                stepId: step.stepId,
                error: `Invalid transition to non-existent step: ${transitionId}`
              });
            }
          }
        }
      }
      
      return {
        isValid: errors.length === 0,
        errors
      };
    } catch (error) {
      throw new Error(`Failed to validate step transitions: ${error.message}`);
    }
  }
}

module.exports = WorkflowStepDefinitionRepository;