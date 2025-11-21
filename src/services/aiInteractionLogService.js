const { AiInteractionLogRepository, UserRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * AI Interaction Log Service
 * Handles business logic for AI interaction log operations
 */
class AiInteractionLogService {
  /**
   * Create a new AI interaction log
   * @param {Object} logData - AI interaction log data
   * @param {string} userId - User ID creating the log
   * @returns {Promise<Object>} Created AI interaction log
   */
  static async createAiInteractionLog(logData, userId) {
    const {
      sessionId,
      interactionType,
      aiModel,
      inputData,
      outputData,
      promptTokens,
      completionTokens,
      totalTokens,
      cost,
      responseTime,
      status,
      errorMessage,
      confidence,
      entityId,
      entityType,
      metadata
    } = logData;

    // Verify user exists
    const userRepo = new UserRepository();
    const user = await userRepo.findById(userId);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Calculate total tokens if not provided
    const calculatedTotalTokens = totalTokens || (promptTokens || 0) + (completionTokens || 0);

    // Create AI interaction log
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    const aiInteractionLog = await aiInteractionLogRepo.create({
      userId,
      sessionId: sessionId || `session_${Date.now()}_${userId}`,
      interactionType,
      aiModel,
      inputData,
      outputData: outputData || {},
      promptTokens: promptTokens || 0,
      completionTokens: completionTokens || 0,
      totalTokens: calculatedTotalTokens,
      cost: cost || 0,
      responseTime: responseTime || 0,
      status: status || 'success',
      errorMessage: errorMessage || null,
      confidence: confidence || null,
      entityId: entityId || null,
      entityType: entityType || null,
      metadata: metadata || {},
      timestamp: new Date()
    });

    return aiInteractionLog;
  }

  /**
   * Get AI interaction logs with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI interaction logs and pagination info
   */
  static async getAiInteractionLogs(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query based on user role
    let query = {};
    
    // Role-based filtering
    if (userRole === 'tax_preparer') {
      query.userId = userId; // Tax preparers can only see their own logs
    }
    // Admin can see all logs

    // Apply additional filters
    if (filters.userId && userRole === 'admin') query.userId = filters.userId;
    if (filters.sessionId) query.sessionId = filters.sessionId;
    if (filters.interactionType) query.interactionType = filters.interactionType;
    if (filters.aiModel) query.aiModel = filters.aiModel;
    if (filters.status) query.status = filters.status;
    if (filters.entityId) query.entityId = filters.entityId;
    if (filters.entityType) query.entityType = filters.entityType;

    const aiInteractionLogRepo = new AiInteractionLogRepository();
    const result = await aiInteractionLogRepo.paginate(query, {
      page,
      limit,
      sort: { timestamp: -1 },
      populate: [
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return {
      aiInteractionLogs: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get AI interaction log by ID
   * @param {string} logId - AI interaction log ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI interaction log
   */
  static async getAiInteractionLogById(logId, userRole, userId) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    const aiInteractionLog = await aiInteractionLogRepo.findById(logId, {
      populate: [
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    if (!aiInteractionLog) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiInteractionLog.userId._id.toString() !== userId) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    return aiInteractionLog;
  }

  /**
   * Update AI interaction log
   * @param {string} logId - AI interaction log ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI interaction log
   */
  static async updateAiInteractionLog(logId, updateData, userRole, userId) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    const aiInteractionLog = await aiInteractionLogRepo.findById(logId);

    if (!aiInteractionLog) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiInteractionLog.userId.toString() !== userId) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    // Calculate total tokens if prompt or completion tokens are updated
    if (updateData.promptTokens !== undefined || updateData.completionTokens !== undefined) {
      const promptTokens = updateData.promptTokens !== undefined ? updateData.promptTokens : aiInteractionLog.promptTokens;
      const completionTokens = updateData.completionTokens !== undefined ? updateData.completionTokens : aiInteractionLog.completionTokens;
      updateData.totalTokens = promptTokens + completionTokens;
    }

    // Update AI interaction log
    const updatedLog = await aiInteractionLogRepo.update(logId, updateData);
    return updatedLog;
  }

  /**
   * Delete AI interaction log
   * @param {string} logId - AI interaction log ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteAiInteractionLog(logId, userRole) {
    // Only admin can delete AI interaction logs
    if (userRole !== 'admin') {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    const aiInteractionLogRepo = new AiInteractionLogRepository();
    const aiInteractionLog = await aiInteractionLogRepo.findById(logId);

    if (!aiInteractionLog) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    // Delete AI interaction log
    await aiInteractionLogRepo.delete(logId);
    return true;
  }

  /**
   * Get AI interaction logs by session ID
   * @param {string} sessionId - Session ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Array>} AI interaction logs
   */
  static async getAiInteractionLogsBySession(sessionId, userRole, userId) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build query based on user role
    let query = { sessionId };
    if (userRole === 'tax_preparer') {
      query.userId = userId; // Tax preparers can only see their own logs
    }

    const aiInteractionLogs = await aiInteractionLogRepo.find(query, {
      sort: { timestamp: 1 }, // Chronological order for session
      populate: [
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return aiInteractionLogs;
  }

  /**
   * Get AI interaction logs by entity
   * @param {string} entityId - Entity ID
   * @param {string} entityType - Entity type
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Array>} AI interaction logs
   */
  static async getAiInteractionLogsByEntity(entityId, entityType, userRole, userId) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build query based on user role
    let query = { entityId };
    if (entityType) {
      query.entityType = entityType;
    }
    if (userRole === 'tax_preparer') {
      query.userId = userId; // Tax preparers can only see their own logs
    }

    const aiInteractionLogs = await aiInteractionLogRepo.find(query, {
      sort: { timestamp: -1 },
      populate: [
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return aiInteractionLogs;
  }

  /**
   * Get AI interaction statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getAiInteractionStatistics(filters, userRole, userId) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.interactionType) baseQuery.interactionType = filters.interactionType;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.timestamp = {};
      if (filters.dateRange.start) {
        baseQuery.timestamp.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.timestamp.$lte = new Date(filters.dateRange.end);
      }
    }

    const statistics = await aiInteractionLogRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get user AI usage summary
   * @param {string} targetUserId - Target user ID
   * @param {string} userRole - User role
   * @param {string} userId - Current user ID
   * @param {Object} dateRange - Date range filter
   * @returns {Promise<Object>} Usage summary
   */
  static async getUserAiUsageSummary(targetUserId, userRole, userId, dateRange = {}) {
    // Check permissions
    if (userRole === 'tax_preparer' && targetUserId !== userId) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build query
    let query = { userId: targetUserId };
    if (dateRange.start || dateRange.end) {
      query.timestamp = {};
      if (dateRange.start) {
        query.timestamp.$gte = new Date(dateRange.start);
      }
      if (dateRange.end) {
        query.timestamp.$lte = new Date(dateRange.end);
      }
    }

    const summary = await aiInteractionLogRepo.getUserUsageSummary(query);
    return summary;
  }

  /**
   * Get AI model usage statistics
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} dateRange - Date range filter
   * @returns {Promise<Object>} Model usage statistics
   */
  static async getAiModelUsageStatistics(userRole, userId, dateRange = {}) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Date range filter
    if (dateRange.start || dateRange.end) {
      baseQuery.timestamp = {};
      if (dateRange.start) {
        baseQuery.timestamp.$gte = new Date(dateRange.start);
      }
      if (dateRange.end) {
        baseQuery.timestamp.$lte = new Date(dateRange.end);
      }
    }

    const modelStats = await aiInteractionLogRepo.getModelUsageStatistics(baseQuery);
    return modelStats;
  }

  /**
   * Get interaction type distribution
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} dateRange - Date range filter
   * @returns {Promise<Object>} Interaction type distribution
   */
  static async getInteractionTypeDistribution(userRole, userId, dateRange = {}) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Date range filter
    if (dateRange.start || dateRange.end) {
      baseQuery.timestamp = {};
      if (dateRange.start) {
        baseQuery.timestamp.$gte = new Date(dateRange.start);
      }
      if (dateRange.end) {
        baseQuery.timestamp.$lte = new Date(dateRange.end);
      }
    }

    const distribution = await aiInteractionLogRepo.getInteractionTypeDistribution(baseQuery);
    return distribution;
  }

  /**
   * Get cost analysis
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Cost analysis
   */
  static async getCostAnalysis(userRole, userId, filters = {}) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.interactionType) baseQuery.interactionType = filters.interactionType;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.timestamp = {};
      if (filters.dateRange.start) {
        baseQuery.timestamp.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.timestamp.$lte = new Date(filters.dateRange.end);
      }
    }

    const costAnalysis = await aiInteractionLogRepo.getCostAnalysis(baseQuery);
    return costAnalysis;
  }

  /**
   * Get performance metrics
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Performance metrics
   */
  static async getPerformanceMetrics(userRole, userId, filters = {}) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.interactionType) baseQuery.interactionType = filters.interactionType;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.timestamp = {};
      if (filters.dateRange.start) {
        baseQuery.timestamp.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.timestamp.$lte = new Date(filters.dateRange.end);
      }
    }

    const performanceMetrics = await aiInteractionLogRepo.getPerformanceMetrics(baseQuery);
    return performanceMetrics;
  }

  /**
   * Get recent AI interactions for user
   * @param {string} targetUserId - Target user ID
   * @param {string} userRole - User role
   * @param {string} userId - Current user ID
   * @param {number} limit - Number of recent interactions to fetch
   * @returns {Promise<Array>} Recent AI interactions
   */
  static async getRecentAiInteractions(targetUserId, userRole, userId, limit = 10) {
    // Check permissions
    if (userRole === 'tax_preparer' && targetUserId !== userId) {
      throw new Error('AI_INTERACTION_LOG_NOT_FOUND');
    }

    const aiInteractionLogRepo = new AiInteractionLogRepository();
    const recentInteractions = await aiInteractionLogRepo.find(
      { userId: targetUserId },
      {
        limit,
        sort: { timestamp: -1 },
        select: 'interactionType aiModel status timestamp responseTime cost'
      }
    );

    return recentInteractions;
  }

  /**
   * Get AI interaction trends
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Interaction trends
   */
  static async getAiInteractionTrends(userRole, userId, filters = {}) {
    const aiInteractionLogRepo = new AiInteractionLogRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.interactionType) baseQuery.interactionType = filters.interactionType;
    
    // Date range filter (default to last 30 days)
    const endDate = filters.dateRange?.end ? new Date(filters.dateRange.end) : new Date();
    const startDate = filters.dateRange?.start ? new Date(filters.dateRange.start) : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    baseQuery.timestamp = {
      $gte: startDate,
      $lte: endDate
    };

    const trends = await aiInteractionLogRepo.getInteractionTrends(baseQuery);
    return trends;
  }
}

module.exports = AiInteractionLogService;