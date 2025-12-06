const { AiWorkflowStateRepository, UserRepository } = require('../repositories');
// const WorkflowInstanceRepository = require('../repositories/WorkflowInstanceRepository'); // Commented out - repository not found
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * AI Workflow State Service
 * Handles business logic for AI workflow state operations
 */
class AiWorkflowStateService {
  /**
   * Create a new AI workflow state
   * @param {Object} stateData - AI workflow state data
   * @param {string} userId - User ID creating the state
   * @returns {Promise<Object>} Created AI workflow state
   */
  static async createAiWorkflowState(stateData, userId) {
    const {
      workflowInstanceId,
      aiModel,
      currentState,
      stateData: currentStateData,
      aiDecisions,
      confidence,
      nextPossibleStates,
      metadata
    } = stateData;

    // Verify workflow instance exists
    // const workflowInstanceRepo = new WorkflowInstanceRepository(); // Commented out - repository not found
    // const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId); // Commented out - repository not found
    // if (!workflowInstance) {
    //   throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    // }

    // Verify user exists
    const userRepo = new UserRepository();
    const user = await userRepo.findById(userId);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Check if AI workflow state already exists for this workflow instance
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const existingState = await aiWorkflowStateRepo.findByWorkflowInstance(workflowInstanceId);
    if (existingState) {
      throw new Error('AI_WORKFLOW_STATE_ALREADY_EXISTS');
    }

    // Create AI workflow state
    const aiWorkflowState = await aiWorkflowStateRepo.create({
      workflowInstanceId,
      userId,
      aiModel,
      currentState,
      previousState: null,
      stateData: currentStateData || {},
      aiDecisions: aiDecisions || [],
      confidence: confidence || null,
      nextPossibleStates: nextPossibleStates || [],
      transitionHistory: [{
        fromState: null,
        toState: currentState,
        timestamp: new Date(),
        aiDecision: null,
        confidence: confidence || null,
        transitionData: {}
      }],
      errorState: false,
      errorMessage: null,
      metadata: metadata || {},
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return aiWorkflowState;
  }

  /**
   * Get AI workflow states with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI workflow states and pagination info
   */
  static async getAiWorkflowStates(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query based on user role
    let query = {};
    
    // Role-based filtering
    if (userRole === 'tax_preparer') {
      query.userId = userId; // Tax preparers can only see their own workflow states
    }
    // Admin can see all workflow states

    // Apply additional filters
    if (filters.workflowInstanceId) query.workflowInstanceId = filters.workflowInstanceId;
    if (filters.userId && userRole === 'admin') query.userId = filters.userId;
    if (filters.aiModel) query.aiModel = filters.aiModel;
    if (filters.currentState) query.currentState = filters.currentState;
    if (filters.errorState !== undefined) query.errorState = filters.errorState;

    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const result = await aiWorkflowStateRepo.paginate(query, {
      page,
      limit,
      sort: { updatedAt: -1 },
      populate: [
        { path: 'workflowInstanceId', select: 'workflowDefinitionId entityId entityType status' },
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return {
      aiWorkflowStates: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get AI workflow state by ID
   * @param {string} stateId - AI workflow state ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI workflow state
   */
  static async getAiWorkflowStateById(stateId, userRole, userId) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findById(stateId, {
      populate: [
        { path: 'workflowInstanceId', select: 'workflowDefinitionId entityId entityType status' },
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiWorkflowState.userId._id.toString() !== userId) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    return aiWorkflowState;
  }

  /**
   * Update AI workflow state
   * @param {string} stateId - AI workflow state ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI workflow state
   */
  static async updateAiWorkflowState(stateId, updateData, userRole, userId) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findById(stateId);

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiWorkflowState.userId.toString() !== userId) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Update timestamp
    updateData.updatedAt = new Date();

    // Update AI workflow state
    const updatedState = await aiWorkflowStateRepo.update(stateId, updateData);
    return updatedState;
  }

  /**
   * Delete AI workflow state
   * @param {string} stateId - AI workflow state ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteAiWorkflowState(stateId, userRole) {
    // Only admin can delete AI workflow states
    if (userRole !== 'admin') {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findById(stateId);

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Delete AI workflow state
    await aiWorkflowStateRepo.delete(stateId);
    return true;
  }

  /**
   * Transition AI workflow state
   * @param {string} stateId - AI workflow state ID
   * @param {string} newState - New state to transition to
   * @param {Object} transitionData - Data for the transition
   * @param {Object} aiDecision - AI decision that triggered the transition
   * @param {number} confidence - Confidence score of the transition
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI workflow state
   */
  static async transitionAiWorkflowState(stateId, newState, transitionData, aiDecision, confidence, userRole, userId) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findById(stateId);

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiWorkflowState.userId.toString() !== userId) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Validate state transition
    if (!this.isValidStateTransition(aiWorkflowState.currentState, newState, aiWorkflowState.nextPossibleStates)) {
      throw new Error('INVALID_STATE_TRANSITION');
    }

    // Create transition record
    const transitionRecord = {
      fromState: aiWorkflowState.currentState,
      toState: newState,
      timestamp: new Date(),
      aiDecision: aiDecision || null,
      confidence: confidence || null,
      transitionData: transitionData || {}
    };

    // Update AI workflow state
    const updateData = {
      previousState: aiWorkflowState.currentState,
      currentState: newState,
      confidence: confidence || aiWorkflowState.confidence,
      transitionHistory: [...aiWorkflowState.transitionHistory, transitionRecord],
      updatedAt: new Date()
    };

    // Add AI decision to decisions array if provided
    if (aiDecision) {
      updateData.aiDecisions = [...aiWorkflowState.aiDecisions, {
        ...aiDecision,
        timestamp: new Date(),
        resultingState: newState
      }];
    }

    // Update state data if provided in transition
    if (transitionData && transitionData.stateData) {
      updateData.stateData = { ...aiWorkflowState.stateData, ...transitionData.stateData };
    }

    // Calculate next possible states based on new current state
    updateData.nextPossibleStates = this.calculateNextPossibleStates(newState);

    const updatedState = await aiWorkflowStateRepo.update(stateId, updateData);
    return updatedState;
  }

  /**
   * Get AI workflow state by workflow instance ID
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI workflow state
   */
  static async getAiWorkflowStateByWorkflowInstance(workflowInstanceId, userRole, userId) {
    // Verify workflow instance exists and user has access
    // const workflowInstanceRepo = new WorkflowInstanceRepository(); // Commented out - repository not found
    // const workflowInstance = await workflowInstanceRepo.findById(workflowInstanceId); // Commented out - repository not found
    // if (!workflowInstance) {
    //   throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && workflowInstance.initiatedBy.toString() !== userId) {
      throw new Error('WORKFLOW_INSTANCE_NOT_FOUND');
    }

    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findByWorkflowInstance(workflowInstanceId, {
      populate: [
        { path: 'workflowInstanceId', select: 'workflowDefinitionId entityId entityType status' },
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    return aiWorkflowState;
  }

  /**
   * Get AI workflow state transition history
   * @param {string} stateId - AI workflow state ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Transition history
   */
  static async getAiWorkflowStateHistory(stateId, userRole, userId) {
    const aiWorkflowState = await this.getAiWorkflowStateById(stateId, userRole, userId);
    return aiWorkflowState.transitionHistory || [];
  }

  /**
   * Get AI workflow state statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getAiWorkflowStateStatistics(filters, userRole, userId) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.currentState) baseQuery.currentState = filters.currentState;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.updatedAt = {};
      if (filters.dateRange.start) {
        baseQuery.updatedAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.updatedAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const statistics = await aiWorkflowStateRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Validate if a state transition is allowed
   * @param {string} currentState - Current state
   * @param {string} newState - New state to transition to
   * @param {Array} nextPossibleStates - Array of possible next states
   * @returns {boolean} Whether the transition is valid
   */
  static isValidStateTransition(currentState, newState, nextPossibleStates) {
    // If no possible states defined, allow any transition
    if (!nextPossibleStates || nextPossibleStates.length === 0) {
      return true;
    }

    // Check if new state is in the list of possible next states
    return nextPossibleStates.includes(newState);
  }

  /**
   * Calculate next possible states based on current state
   * @param {string} currentState - Current state
   * @returns {Array} Array of possible next states
   */
  static calculateNextPossibleStates(currentState) {
    // Define state transition rules
    const stateTransitions = {
      'initialized': ['analyzing', 'error'],
      'analyzing': ['processing', 'validation_required', 'error'],
      'processing': ['review_required', 'completed', 'error'],
      'validation_required': ['processing', 'manual_review', 'error'],
      'review_required': ['approved', 'rejected', 'revision_needed'],
      'manual_review': ['approved', 'rejected', 'revision_needed'],
      'revision_needed': ['processing', 'manual_review'],
      'approved': ['completed'],
      'rejected': ['revision_needed', 'cancelled'],
      'completed': [],
      'cancelled': [],
      'error': ['retry', 'manual_review', 'cancelled']
    };

    return stateTransitions[currentState] || [];
  }

  /**
   * Set AI workflow state to error
   * @param {string} stateId - AI workflow state ID
   * @param {string} errorMessage - Error message
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI workflow state
   */
  static async setAiWorkflowStateError(stateId, errorMessage, userRole, userId) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findById(stateId);

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiWorkflowState.userId.toString() !== userId) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Update to error state
    const updateData = {
      previousState: aiWorkflowState.currentState,
      currentState: 'error',
      errorState: true,
      errorMessage,
      nextPossibleStates: ['retry', 'manual_review', 'cancelled'],
      updatedAt: new Date()
    };

    // Add transition record
    const transitionRecord = {
      fromState: aiWorkflowState.currentState,
      toState: 'error',
      timestamp: new Date(),
      aiDecision: null,
      confidence: null,
      transitionData: { errorMessage }
    };

    updateData.transitionHistory = [...aiWorkflowState.transitionHistory, transitionRecord];

    const updatedState = await aiWorkflowStateRepo.update(stateId, updateData);
    return updatedState;
  }

  /**
   * Reset AI workflow state from error
   * @param {string} stateId - AI workflow state ID
   * @param {string} resetToState - State to reset to
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI workflow state
   */
  static async resetAiWorkflowStateFromError(stateId, resetToState, userRole, userId) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const aiWorkflowState = await aiWorkflowStateRepo.findById(stateId);

    if (!aiWorkflowState) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiWorkflowState.userId.toString() !== userId) {
      throw new Error('AI_WORKFLOW_STATE_NOT_FOUND');
    }

    // Verify current state is error
    if (!aiWorkflowState.errorState || aiWorkflowState.currentState !== 'error') {
      throw new Error('WORKFLOW_NOT_IN_ERROR_STATE');
    }

    // Reset from error state
    const updateData = {
      previousState: 'error',
      currentState: resetToState,
      errorState: false,
      errorMessage: null,
      nextPossibleStates: this.calculateNextPossibleStates(resetToState),
      updatedAt: new Date()
    };

    // Add transition record
    const transitionRecord = {
      fromState: 'error',
      toState: resetToState,
      timestamp: new Date(),
      aiDecision: null,
      confidence: null,
      transitionData: { resetFromError: true }
    };

    updateData.transitionHistory = [...aiWorkflowState.transitionHistory, transitionRecord];

    const updatedState = await aiWorkflowStateRepo.update(stateId, updateData);
    return updatedState;
  }

  /**
   * Get AI workflow states in error
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} pagination - Pagination options
   * @returns {Promise<Object>} AI workflow states in error
   */
  static async getAiWorkflowStatesInError(userRole, userId, pagination = {}) {
    const { page = 1, limit = 10 } = pagination;
    
    // Build query based on user role
    let query = { errorState: true };
    if (userRole === 'tax_preparer') {
      query.userId = userId;
    }

    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    const result = await aiWorkflowStateRepo.paginate(query, {
      page,
      limit,
      sort: { updatedAt: -1 },
      populate: [
        { path: 'workflowInstanceId', select: 'workflowDefinitionId entityId entityType status' },
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return {
      aiWorkflowStatesInError: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get AI decision analytics
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} AI decision analytics
   */
  static async getAiDecisionAnalytics(userRole, userId, filters = {}) {
    const aiWorkflowStateRepo = new AiWorkflowStateRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.updatedAt = {};
      if (filters.dateRange.start) {
        baseQuery.updatedAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.updatedAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const analytics = await aiWorkflowStateRepo.getAiDecisionAnalytics(baseQuery);
    return analytics;
  }
}

module.exports = AiWorkflowStateService;