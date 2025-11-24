const BaseRepository = require('./BaseRepository');
const WorkflowStepExecution = require('../models/WorkflowStepExecution');

/**
 * Workflow Step Execution Repository
 * Handles all database operations for WorkflowStepExecution model
 */
class WorkflowStepExecutionRepository extends BaseRepository {
  constructor() {
    super(WorkflowStepExecution);
  }

  /**
   * Find workflow step executions by workflow instance ID
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByWorkflowInstanceId(workflowInstanceId, options = {}) {
    try {
      return await this.find({ workflowInstanceId }, {
        sort: { startedAt: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by workflow instance ID: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions by step definition ID
   * @param {string} stepDefinitionId - Step definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByStepDefinitionId(stepDefinitionId, options = {}) {
    try {
      return await this.find({ stepDefinitionId }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by step definition ID: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions by step ID
   * @param {string} stepId - Step ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByStepId(stepId, options = {}) {
    try {
      return await this.find({ stepId }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by step ID: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions by status
   * @param {string} status - Status (pending, in_progress, completed, skipped, failed, waiting_approval)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by status: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions assigned to user
   * @param {string} assignedTo - User ID assigned to
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByAssignedTo(assignedTo, options = {}) {
    try {
      return await this.find({ assignedTo }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by assigned to: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions executed by user
   * @param {string} executedBy - User ID executed by
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByExecutedBy(executedBy, options = {}) {
    try {
      return await this.find({ executedBy }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by executed by: ${error.message}`);
    }
  }

  /**
   * Find active workflow step executions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active workflow step executions
   */
  async findActiveExecutions(options = {}) {
    try {
      return await this.find({
        status: { $in: ['pending', 'in_progress', 'waiting_approval'] }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find active workflow step executions: ${error.message}`);
    }
  }

  /**
   * Find completed workflow step executions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of completed workflow step executions
   */
  async findCompletedExecutions(options = {}) {
    try {
      return await this.find({ status: 'completed' }, options);
    } catch (error) {
      throw new Error(`Failed to find completed workflow step executions: ${error.message}`);
    }
  }

  /**
   * Find failed workflow step executions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of failed workflow step executions
   */
  async findFailedExecutions(options = {}) {
    try {
      return await this.find({ status: 'failed' }, options);
    } catch (error) {
      throw new Error(`Failed to find failed workflow step executions: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions waiting for approval
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions waiting for approval
   */
  async findWaitingForApproval(options = {}) {
    try {
      return await this.find({ status: 'waiting_approval' }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions waiting for approval: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions by duration range
   * @param {number} minDuration - Minimum duration in minutes
   * @param {number} maxDuration - Maximum duration in minutes
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByDurationRange(minDuration, maxDuration, options = {}) {
    try {
      return await this.find({
        durationMinutes: {
          $gte: minDuration,
          $lte: maxDuration
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by duration range: ${error.message}`);
    }
  }

  /**
   * Find long-running workflow step executions
   * @param {number} thresholdMinutes - Duration threshold in minutes
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of long-running workflow step executions
   */
  async findLongRunningExecutions(thresholdMinutes = 60, options = {}) {
    try {
      return await this.find({
        durationMinutes: { $gte: thresholdMinutes },
        status: { $in: ['completed', 'failed'] }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find long-running workflow step executions: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions with retries
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions with retries
   */
  async findWithRetries(options = {}) {
    try {
      return await this.find({
        retryCount: { $gt: 0 }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions with retries: ${error.message}`);
    }
  }

  /**
   * Find workflow step executions by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow step executions
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        startedAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow step executions by date range: ${error.message}`);
    }
  }

  /**
   * Get current step execution for workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @returns {Promise<Object|null>} Current step execution or null
   */
  async getCurrentStepExecution(workflowInstanceId) {
    try {
      return await this.findOne({
        workflowInstanceId,
        status: { $in: ['pending', 'in_progress', 'waiting_approval'] }
      }, {
        sort: { startedAt: -1 }
      });
    } catch (error) {
      throw new Error(`Failed to get current step execution: ${error.message}`);
    }
  }

  /**
   * Get step execution statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Step execution statistics
   */
  async getExecutionStatistics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            startedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalExecutions: { $sum: 1 },
            completedExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            failedExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            pendingExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            },
            inProgressExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] }
            },
            waitingApprovalExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'waiting_approval'] }, 1, 0] }
            },
            skippedExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'skipped'] }, 1, 0] }
            },
            averageDuration: { $avg: '$durationMinutes' },
            maxDuration: { $max: '$durationMinutes' },
            minDuration: { $min: '$durationMinutes' },
            totalRetries: { $sum: '$retryCount' },
            executionsWithRetries: {
              $sum: { $cond: [{ $gt: ['$retryCount', 0] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            successRate: {
              $divide: ['$completedExecutions', '$totalExecutions']
            },
            failureRate: {
              $divide: ['$failedExecutions', '$totalExecutions']
            },
            retryRate: {
              $divide: ['$executionsWithRetries', '$totalExecutions']
            }
          }
        }
      ]);
      
      return result[0] || {
        totalExecutions: 0,
        completedExecutions: 0,
        failedExecutions: 0,
        pendingExecutions: 0,
        inProgressExecutions: 0,
        waitingApprovalExecutions: 0,
        skippedExecutions: 0,
        averageDuration: 0,
        maxDuration: 0,
        minDuration: 0,
        totalRetries: 0,
        executionsWithRetries: 0,
        successRate: 0,
        failureRate: 0,
        retryRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get execution statistics: ${error.message}`);
    }
  }

  /**
   * Get step performance statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of step performance statistics
   */
  async getStepPerformanceStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            startedAt: {
              $gte: startDate,
              $lte: endDate
            },
            status: 'completed'
          }
        },
        {
          $group: {
            _id: '$stepId',
            stepName: { $first: '$stepName' },
            executionCount: { $sum: 1 },
            averageDuration: { $avg: '$durationMinutes' },
            maxDuration: { $max: '$durationMinutes' },
            minDuration: { $min: '$durationMinutes' },
            totalRetries: { $sum: '$retryCount' },
            executionsWithRetries: {
              $sum: { $cond: [{ $gt: ['$retryCount', 0] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            retryRate: {
              $divide: ['$executionsWithRetries', '$executionCount']
            }
          }
        },
        { $sort: { executionCount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get step performance statistics: ${error.message}`);
    }
  }

  /**
   * Get user execution summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User execution summary
   */
  async getUserExecutionSummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            $or: [
              { assignedTo: mongoose.Types.ObjectId(userId) },
              { executedBy: mongoose.Types.ObjectId(userId) }
            ],
            startedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalAssigned: {
              $sum: { $cond: [{ $eq: ['$assignedTo', mongoose.Types.ObjectId(userId)] }, 1, 0] }
            },
            totalExecuted: {
              $sum: { $cond: [{ $eq: ['$executedBy', mongoose.Types.ObjectId(userId)] }, 1, 0] }
            },
            completedExecutions: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            averageDuration: { $avg: '$durationMinutes' },
            uniqueSteps: { $addToSet: '$stepId' }
          }
        },
        {
          $addFields: {
            uniqueStepsCount: { $size: '$uniqueSteps' }
          }
        }
      ]);
      
      return result[0] || {
        totalAssigned: 0,
        totalExecuted: 0,
        completedExecutions: 0,
        averageDuration: 0,
        uniqueStepsCount: 0
      };
    } catch (error) {
      throw new Error(`Failed to get user execution summary: ${error.message}`);
    }
  }
}

module.exports = WorkflowStepExecutionRepository;