const BaseRepository = require('./BaseRepository');
const WorkflowInstance = require('../models/WorkflowInstance');

/**
 * Workflow Instance Repository
 * Handles all database operations for WorkflowInstance model
 */
class WorkflowInstanceRepository extends BaseRepository {
  constructor() {
    super(WorkflowInstance);
  }

  /**
   * Find workflow instances by workflow definition ID
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByWorkflowDefinition(workflowDefinitionId, options = {}) {
    try {
      return await this.find({ workflowDefinitionId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow instances by definition: ${error.message}`);
    }
  }

  /**
   * Find workflow instances by entity
   * @param {string} entityId - Entity ID
   * @param {string} entityType - Entity type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByEntity(entityId, entityType, options = {}) {
    try {
      return await this.find({ entityId, entityType }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow instances by entity: ${error.message}`);
    }
  }

  /**
   * Find workflow instances by initiator
   * @param {string} initiatedBy - User ID who initiated the workflow
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByInitiator(initiatedBy, options = {}) {
    try {
      return await this.find({ initiatedBy }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow instances by initiator: ${error.message}`);
    }
  }

  /**
   * Find workflow instances by status
   * @param {string} status - Workflow status (active, paused, completed, cancelled, error)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow instances by status: ${error.message}`);
    }
  }

  /**
   * Find active workflow instances
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active workflow instances
   */
  async findActiveInstances(options = {}) {
    try {
      return await this.find({ status: 'active' }, options);
    } catch (error) {
      throw new Error(`Failed to find active workflow instances: ${error.message}`);
    }
  }

  /**
   * Find completed workflow instances
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of completed workflow instances
   */
  async findCompletedInstances(options = {}) {
    try {
      return await this.find({ status: 'completed' }, options);
    } catch (error) {
      throw new Error(`Failed to find completed workflow instances: ${error.message}`);
    }
  }

  /**
   * Find workflow instances by current step
   * @param {string} currentStepId - Current step ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByCurrentStep(currentStepId, options = {}) {
    try {
      return await this.find({ currentStepId }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow instances by current step: ${error.message}`);
    }
  }

  /**
   * Find workflow instances by progress range
   * @param {number} minProgress - Minimum progress percentage
   * @param {number} maxProgress - Maximum progress percentage
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByProgressRange(minProgress, maxProgress, options = {}) {
    try {
      return await this.find({
        progressPercentage: {
          $gte: minProgress,
          $lte: maxProgress
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow instances by progress range: ${error.message}`);
    }
  }

  /**
   * Find stalled workflow instances
   * @param {number} hours - Hours since last activity
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of stalled workflow instances
   */
  async findStalledInstances(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        status: 'active',
        lastActivityAt: { $lt: cutoffDate }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find stalled workflow instances: ${error.message}`);
    }
  }

  /**
   * Find workflow instances with errors
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances with errors
   */
  async findInstancesWithErrors(options = {}) {
    try {
      return await this.find({
        $or: [
          { status: 'error' },
          { errorMessage: { $exists: true, $ne: null } }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow instances with errors: ${error.message}`);
    }
  }

  /**
   * Find workflow instances by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow instances
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow instances by date range: ${error.message}`);
    }
  }

  /**
   * Update workflow status
   * @param {string} instanceId - Workflow instance ID
   * @param {string} status - New status
   * @param {string} errorMessage - Error message (optional)
   * @returns {Promise<Object>} Updated workflow instance
   */
  async updateStatus(instanceId, status, errorMessage = null) {
    try {
      const updateData = {
        status,
        lastActivityAt: new Date()
      };
      
      if (status === 'completed') {
        updateData.completedAt = new Date();
        updateData.progressPercentage = 100;
      }
      
      if (errorMessage) {
        updateData.errorMessage = errorMessage;
      }
      
      return await this.update(instanceId, updateData);
    } catch (error) {
      throw new Error(`Failed to update workflow status: ${error.message}`);
    }
  }

  /**
   * Update current step
   * @param {string} instanceId - Workflow instance ID
   * @param {string} stepId - New current step ID
   * @param {Object} stepData - Step data (optional)
   * @returns {Promise<Object>} Updated workflow instance
   */
  async updateCurrentStep(instanceId, stepId, stepData = {}) {
    try {
      const instance = await this.findById(instanceId);
      if (!instance) {
        throw new Error('Workflow instance not found');
      }
      
      return await instance.advanceToStep(stepId, stepData);
    } catch (error) {
      throw new Error(`Failed to update current step: ${error.message}`);
    }
  }

  /**
   * Complete current step
   * @param {string} instanceId - Workflow instance ID
   * @param {string} stepId - Step ID to complete
   * @param {Object} outputData - Step output data
   * @returns {Promise<Object>} Updated workflow instance
   */
  async completeStep(instanceId, stepId, outputData = {}) {
    try {
      const instance = await this.findById(instanceId);
      if (!instance) {
        throw new Error('Workflow instance not found');
      }
      
      return await instance.completeStep(stepId, outputData);
    } catch (error) {
      throw new Error(`Failed to complete step: ${error.message}`);
    }
  }

  /**
   * Pause workflow instance
   * @param {string} instanceId - Workflow instance ID
   * @param {string} reason - Reason for pausing
   * @returns {Promise<Object>} Updated workflow instance
   */
  async pauseWorkflow(instanceId, reason = '') {
    try {
      const instance = await this.findById(instanceId);
      if (!instance) {
        throw new Error('Workflow instance not found');
      }
      
      return await instance.pause(reason);
    } catch (error) {
      throw new Error(`Failed to pause workflow: ${error.message}`);
    }
  }

  /**
   * Resume workflow instance
   * @param {string} instanceId - Workflow instance ID
   * @returns {Promise<Object>} Updated workflow instance
   */
  async resumeWorkflow(instanceId) {
    try {
      return await this.update(instanceId, {
        status: 'active',
        lastActivityAt: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to resume workflow: ${error.message}`);
    }
  }

  /**
   * Cancel workflow instance
   * @param {string} instanceId - Workflow instance ID
   * @param {string} reason - Reason for cancellation
   * @returns {Promise<Object>} Updated workflow instance
   */
  async cancelWorkflow(instanceId, reason = '') {
    try {
      return await this.update(instanceId, {
        status: 'cancelled',
        lastActivityAt: new Date(),
        errorMessage: reason
      });
    } catch (error) {
      throw new Error(`Failed to cancel workflow: ${error.message}`);
    }
  }

  /**
   * Update workflow data
   * @param {string} instanceId - Workflow instance ID
   * @param {Object} workflowData - Workflow data to merge
   * @returns {Promise<Object>} Updated workflow instance
   */
  async updateWorkflowData(instanceId, workflowData) {
    try {
      const instance = await this.findById(instanceId);
      if (!instance) {
        throw new Error('Workflow instance not found');
      }
      
      const mergedData = { ...instance.workflowData, ...workflowData };
      
      return await this.update(instanceId, {
        workflowData: mergedData,
        lastActivityAt: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to update workflow data: ${error.message}`);
    }
  }

  /**
   * Get workflow instance statistics
   * @param {Object} filters - Optional filters
   * @returns {Promise<Object>} Workflow instance statistics
   */
  async getInstanceStats(filters = {}) {
    try {
      const matchStage = { ...filters };
      
      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalInstances: { $sum: 1 },
            activeInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
            },
            pausedInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'paused'] }, 1, 0] }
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
            avgDuration: {
              $avg: {
                $cond: [
                  { $ne: ['$completedAt', null] },
                  { $subtract: ['$completedAt', '$startedAt'] },
                  null
                ]
              }
            }
          }
        }
      ]);

      const statusStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgProgress: { $avg: '$progressPercentage' }
          }
        }
      ]);

      const workflowStats = await this.aggregate([
        { $match: matchStage },
        {
          $lookup: {
            from: 'workflowdefinitions',
            localField: 'workflowDefinitionId',
            foreignField: '_id',
            as: 'workflow'
          }
        },
        { $unwind: '$workflow' },
        {
          $group: {
            _id: {
              workflowName: '$workflow.workflowName',
              workflowType: '$workflow.workflowType'
            },
            count: { $sum: 1 },
            avgProgress: { $avg: '$progressPercentage' },
            completionRate: {
              $avg: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);

      return {
        summary: stats[0] || {
          totalInstances: 0,
          activeInstances: 0,
          pausedInstances: 0,
          completedInstances: 0,
          cancelledInstances: 0,
          errorInstances: 0,
          avgProgress: 0,
          avgDuration: 0
        },
        statusDistribution: statusStats,
        workflowDistribution: workflowStats
      };
    } catch (error) {
      throw new Error(`Failed to get instance statistics: ${error.message}`);
    }
  }

  /**
   * Get workflow performance metrics
   * @param {string} workflowDefinitionId - Workflow definition ID (optional)
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Object>} Performance metrics
   */
  async getPerformanceMetrics(workflowDefinitionId = null, startDate = null, endDate = null) {
    try {
      const matchStage = {};
      
      if (workflowDefinitionId) {
        matchStage.workflowDefinitionId = workflowDefinitionId;
      }
      
      if (startDate && endDate) {
        matchStage.createdAt = {
          $gte: startDate,
          $lte: endDate
        };
      }
      
      const metrics = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalInstances: { $sum: 1 },
            completedInstances: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            avgCompletionTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$completedAt', null] }, { $ne: ['$startedAt', null] }] },
                  { $divide: [{ $subtract: ['$completedAt', '$startedAt'] }, 1000 * 60 * 60] }, // hours
                  null
                ]
              }
            },
            minCompletionTime: {
              $min: {
                $cond: [
                  { $and: [{ $ne: ['$completedAt', null] }, { $ne: ['$startedAt', null] }] },
                  { $divide: [{ $subtract: ['$completedAt', '$startedAt'] }, 1000 * 60 * 60] },
                  null
                ]
              }
            },
            maxCompletionTime: {
              $max: {
                $cond: [
                  { $and: [{ $ne: ['$completedAt', null] }, { $ne: ['$startedAt', null] }] },
                  { $divide: [{ $subtract: ['$completedAt', '$startedAt'] }, 1000 * 60 * 60] },
                  null
                ]
              }
            },
            avgProgress: { $avg: '$progressPercentage' },
            successRate: {
              $avg: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            errorRate: {
              $avg: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] }
            },
            cancellationRate: {
              $avg: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
            }
          }
        }
      ]);
      
      return metrics[0] || {
        totalInstances: 0,
        completedInstances: 0,
        avgCompletionTime: 0,
        minCompletionTime: 0,
        maxCompletionTime: 0,
        avgProgress: 0,
        successRate: 0,
        errorRate: 0,
        cancellationRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get performance metrics: ${error.message}`);
    }
  }

  /**
   * Search workflow instances
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching workflow instances
   */
  async searchInstances(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { currentStepId: regex },
          { entityType: regex },
          { errorMessage: regex }
        ]
      }, {
        populate: [
          { path: 'workflowDefinitionId', select: 'workflowName workflowType' },
          { path: 'initiatedBy', select: 'firstName lastName email' }
        ],
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to search workflow instances: ${error.message}`);
    }
  }

  /**
   * Clean up old completed instances
   * @param {number} days - Days to keep completed instances
   * @returns {Promise<Object>} Delete result
   */
  async cleanupOldInstances(days = 90) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.deleteMany({
        status: 'completed',
        completedAt: { $lt: cutoffDate }
      });
    } catch (error) {
      throw new Error(`Failed to cleanup old instances: ${error.message}`);
    }
  }
}

module.exports = WorkflowInstanceRepository;