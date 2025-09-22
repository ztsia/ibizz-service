const BaseRepository = require('./BaseRepository');
const AiInteractionLog = require('../models/AiInteractionLog');

/**
 * AI Interaction Log Repository
 * Handles all database operations for AiInteractionLog model
 */
class AiInteractionLogRepository extends BaseRepository {
  constructor() {
    super(AiInteractionLog);
  }

  /**
   * Find AI interactions by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by user ID: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by session ID
   * @param {string} sessionId - Session ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findBySessionId(sessionId, options = {}) {
    try {
      return await this.find({ sessionId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by session ID: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by client ID: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by interaction type
   * @param {string} interactionType - Interaction type (chat, analysis, classification, workflow, assistance)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByInteractionType(interactionType, options = {}) {
    try {
      return await this.find({ interactionType }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by interaction type: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by agent type
   * @param {string} agentType - Agent type (welcome, classifier, analyzer, rag, workflow, help, chat)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByAgentType(agentType, options = {}) {
    try {
      return await this.find({ agentType }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by agent type: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by status
   * @param {string} status - Status (success, error, timeout)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by status: ${error.message}`);
    }
  }

  /**
   * Find AI interactions with feedback
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs with feedback
   */
  async findWithFeedback(options = {}) {
    try {
      return await this.find({
        feedbackRating: { $exists: true, $ne: null }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions with feedback: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by feedback rating
   * @param {string} rating - Feedback rating (1-5)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByFeedbackRating(rating, options = {}) {
    try {
      return await this.find({ feedbackRating: rating }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by feedback rating: ${error.message}`);
    }
  }

  /**
   * Find recent AI interactions
   * @param {number} hours - Hours to look back (default: 24)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent AI interaction logs
   */
  async findRecentInteractions(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        interactionDate: { $gte: cutoffDate }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find recent AI interactions: ${error.message}`);
    }
  }

  /**
   * Find slow AI interactions
   * @param {number} thresholdMs - Processing time threshold in milliseconds
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of slow AI interaction logs
   */
  async findSlowInteractions(thresholdMs = 5000, options = {}) {
    try {
      return await this.find({
        processingTime: { $gte: thresholdMs }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find slow AI interactions: ${error.message}`);
    }
  }

  /**
   * Find AI interactions by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI interaction logs
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        interactionDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find AI interactions by date range: ${error.message}`);
    }
  }

  /**
   * Get interaction statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Interaction statistics
   */
  async getInteractionStatistics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            interactionDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalInteractions: { $sum: 1 },
            successfulInteractions: {
              $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
            },
            errorInteractions: {
              $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] }
            },
            timeoutInteractions: {
              $sum: { $cond: [{ $eq: ['$status', 'timeout'] }, 1, 0] }
            },
            averageProcessingTime: { $avg: '$processingTime' },
            maxProcessingTime: { $max: '$processingTime' },
            minProcessingTime: { $min: '$processingTime' },
            interactionsWithFeedback: {
              $sum: { $cond: [{ $ne: ['$feedbackRating', null] }, 1, 0] }
            },
            averageFeedbackRating: {
              $avg: {
                $convert: {
                  input: '$feedbackRating',
                  to: 'double',
                  onError: null
                }
              }
            }
          }
        }
      ]);
      
      return result[0] || {
        totalInteractions: 0,
        successfulInteractions: 0,
        errorInteractions: 0,
        timeoutInteractions: 0,
        averageProcessingTime: 0,
        maxProcessingTime: 0,
        minProcessingTime: 0,
        interactionsWithFeedback: 0,
        averageFeedbackRating: 0
      };
    } catch (error) {
      throw new Error(`Failed to get interaction statistics: ${error.message}`);
    }
  }

  /**
   * Get agent type statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of agent type statistics
   */
  async getAgentTypeStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            interactionDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: '$agentType',
            totalInteractions: { $sum: 1 },
            successRate: {
              $avg: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
            },
            averageProcessingTime: { $avg: '$processingTime' },
            averageFeedbackRating: {
              $avg: {
                $convert: {
                  input: '$feedbackRating',
                  to: 'double',
                  onError: null
                }
              }
            }
          }
        },
        { $sort: { totalInteractions: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get agent type statistics: ${error.message}`);
    }
  }

  /**
   * Get user interaction summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User interaction summary
   */
  async getUserInteractionSummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            userId: mongoose.Types.ObjectId(userId),
            interactionDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalInteractions: { $sum: 1 },
            uniqueSessions: { $addToSet: '$sessionId' },
            interactionTypes: { $addToSet: '$interactionType' },
            agentTypes: { $addToSet: '$agentType' },
            averageProcessingTime: { $avg: '$processingTime' },
            feedbackGiven: {
              $sum: { $cond: [{ $ne: ['$feedbackRating', null] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            uniqueSessionsCount: { $size: '$uniqueSessions' }
          }
        }
      ]);
      
      return result[0] || {
        totalInteractions: 0,
        uniqueSessionsCount: 0,
        interactionTypes: [],
        agentTypes: [],
        averageProcessingTime: 0,
        feedbackGiven: 0
      };
    } catch (error) {
      throw new Error(`Failed to get user interaction summary: ${error.message}`);
    }
  }
}

module.exports = AiInteractionLogRepository;