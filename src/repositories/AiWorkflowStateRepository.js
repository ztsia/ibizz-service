const BaseRepository = require('./BaseRepository');
const AiWorkflowState = require('../models/AiWorkflowState');

/**
 * AI Workflow State Repository
 * Handles all database operations for AiWorkflowState model
 */
class AiWorkflowStateRepository extends BaseRepository {
  constructor() {
    super(AiWorkflowState);
  }

  /**
   * Find AI workflow state by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI workflow states
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI workflow states by user ID: ${error.message}`);
    }
  }

  /**
   * Find AI workflow state by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI workflow states
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI workflow states by client ID: ${error.message}`);
    }
  }

  /**
   * Find AI workflow state by workflow instance ID
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} AI workflow state or null
   */
  async findByWorkflowInstanceId(workflowInstanceId, options = {}) {
    try {
      return await this.findOne({ workflowInstanceId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI workflow state by workflow instance ID: ${error.message}`);
    }
  }

  /**
   * Find AI workflow state by session ID
   * @param {string} sessionId - Session ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} AI workflow state or null
   */
  async findBySessionId(sessionId, options = {}) {
    try {
      return await this.findOne({ sessionId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI workflow state by session ID: ${error.message}`);
    }
  }

  /**
   * Find active AI workflow states
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active AI workflow states
   */
  async findActiveStates(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Failed to find active AI workflow states: ${error.message}`);
    }
  }

  /**
   * Find AI workflow states by current step ID
   * @param {string} stepId - Current step ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI workflow states
   */
  async findByCurrentStepId(stepId, options = {}) {
    try {
      return await this.find({ currentStepId: stepId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI workflow states by current step ID: ${error.message}`);
    }
  }

  /**
   * Find AI workflow states with recent activity
   * @param {number} hours - Hours to look back for activity
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI workflow states
   */
  async findRecentlyActive(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        lastActivity: { $gte: cutoffDate },
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find recently active AI workflow states: ${error.message}`);
    }
  }

  /**
   * Update workflow data
   * @param {string} id - AI workflow state ID
   * @param {Object} workflowData - Workflow data to update
   * @returns {Promise<Object>} Updated AI workflow state
   */
  async updateWorkflowData(id, workflowData) {
    try {
      return await this.update(id, {
        workflowData,
        lastActivity: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to update workflow data: ${error.message}`);
    }
  }

  /**
   * Update agent states
   * @param {string} id - AI workflow state ID
   * @param {Object} agentStates - Agent states to update
   * @returns {Promise<Object>} Updated AI workflow state
   */
  async updateAgentStates(id, agentStates) {
    try {
      return await this.update(id, {
        agentStates,
        lastActivity: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to update agent states: ${error.message}`);
    }
  }

  /**
   * Add step to history
   * @param {string} id - AI workflow state ID
   * @param {Object} stepData - Step data to add to history
   * @returns {Promise<Object>} Updated AI workflow state
   */
  async addStepToHistory(id, stepData) {
    try {
      const state = await this.findById(id);
      if (!state) {
        throw new Error('AI workflow state not found');
      }

      const stepHistory = state.stepHistory || [];
      stepHistory.push({
        ...stepData,
        timestamp: new Date()
      });

      return await this.update(id, {
        stepHistory,
        lastActivity: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to add step to history: ${error.message}`);
    }
  }

  /**
   * Deactivate AI workflow state
   * @param {string} id - AI workflow state ID
   * @returns {Promise<Object>} Updated AI workflow state
   */
  async deactivate(id) {
    try {
      return await this.update(id, {
        isActive: false,
        lastActivity: new Date()
      });
    } catch (error) {
      throw new Error(`Failed to deactivate AI workflow state: ${error.message}`);
    }
  }
}

module.exports = AiWorkflowStateRepository;