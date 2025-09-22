const BaseRepository = require('./BaseRepository');
const AiStepAssistance = require('../models/AiStepAssistance');

/**
 * AI Step Assistance Repository
 * Handles all database operations for AiStepAssistance model
 */
class AiStepAssistanceRepository extends BaseRepository {
  constructor() {
    super(AiStepAssistance);
  }

  /**
   * Find AI step assistance by step execution ID
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI step assistance records
   */
  async findByStepExecutionId(stepExecutionId, options = {}) {
    try {
      return await this.find({ stepExecutionId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI step assistance by step execution ID: ${error.message}`);
    }
  }

  /**
   * Find AI step assistance by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI step assistance records
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI step assistance by user ID: ${error.message}`);
    }
  }

  /**
   * Find AI step assistance by assistance type
   * @param {string} assistanceType - Assistance type (classification, extraction, validation, suggestion, automation)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI step assistance records
   */
  async findByAssistanceType(assistanceType, options = {}) {
    try {
      return await this.find({ assistanceType }, options);
    } catch (error) {
      throw new Error(`Failed to find AI step assistance by assistance type: ${error.message}`);
    }
  }

  /**
   * Find accepted AI step assistance
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of accepted AI step assistance records
   */
  async findAcceptedAssistance(options = {}) {
    try {
      return await this.find({ wasAccepted: true }, options);
    } catch (error) {
      throw new Error(`Failed to find accepted AI step assistance: ${error.message}`);
    }
  }

  /**
   * Find AI step assistance by confidence score range
   * @param {number} minScore - Minimum confidence score
   * @param {number} maxScore - Maximum confidence score
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI step assistance records
   */
  async findByConfidenceRange(minScore, maxScore, options = {}) {
    try {
      return await this.find({
        confidenceScore: {
          $gte: minScore,
          $lte: maxScore
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find AI step assistance by confidence range: ${error.message}`);
    }
  }

  /**
   * Find high confidence AI step assistance
   * @param {number} threshold - Confidence threshold (default: 0.8)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of high confidence AI step assistance records
   */
  async findHighConfidenceAssistance(threshold = 0.8, options = {}) {
    try {
      return await this.find({
        confidenceScore: { $gte: threshold }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find high confidence AI step assistance: ${error.message}`);
    }
  }

  /**
   * Find AI step assistance with feedback
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI step assistance records with feedback
   */
  async findWithFeedback(options = {}) {
    try {
      return await this.find({
        feedback: { $exists: true, $ne: null, $ne: '' }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find AI step assistance with feedback: ${error.message}`);
    }
  }

  /**
   * Find recent AI step assistance
   * @param {number} hours - Hours to look back (default: 24)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent AI step assistance records
   */
  async findRecentAssistance(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        processedAt: { $gte: cutoffDate }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find recent AI step assistance: ${error.message}`);
    }
  }

  /**
   * Update acceptance status
   * @param {string} id - AI step assistance ID
   * @param {boolean} wasAccepted - Whether the assistance was accepted
   * @param {string} feedback - Optional feedback
   * @returns {Promise<Object>} Updated AI step assistance
   */
  async updateAcceptanceStatus(id, wasAccepted, feedback = '') {
    try {
      return await this.update(id, {
        wasAccepted,
        feedback
      });
    } catch (error) {
      throw new Error(`Failed to update acceptance status: ${error.message}`);
    }
  }

  /**
   * Get assistance statistics by type
   * @param {Date} startDate - Start date for statistics
   * @param {Date} endDate - End date for statistics
   * @returns {Promise<Array>} Array of assistance statistics
   */
  async getAssistanceStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            processedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: '$assistanceType',
            totalCount: { $sum: 1 },
            acceptedCount: {
              $sum: { $cond: ['$wasAccepted', 1, 0] }
            },
            averageConfidence: { $avg: '$confidenceScore' },
            maxConfidence: { $max: '$confidenceScore' },
            minConfidence: { $min: '$confidenceScore' }
          }
        },
        {
          $addFields: {
            acceptanceRate: {
              $divide: ['$acceptedCount', '$totalCount']
            }
          }
        },
        { $sort: { totalCount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get assistance statistics: ${error.message}`);
    }
  }

  /**
   * Get user assistance summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User assistance summary
   */
  async getUserAssistanceSummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            userId: mongoose.Types.ObjectId(userId),
            processedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalAssistance: { $sum: 1 },
            acceptedAssistance: {
              $sum: { $cond: ['$wasAccepted', 1, 0] }
            },
            averageConfidence: { $avg: '$confidenceScore' },
            assistanceTypes: { $addToSet: '$assistanceType' }
          }
        }
      ]);
      
      return result[0] || {
        totalAssistance: 0,
        acceptedAssistance: 0,
        averageConfidence: 0,
        assistanceTypes: []
      };
    } catch (error) {
      throw new Error(`Failed to get user assistance summary: ${error.message}`);
    }
  }
}

module.exports = AiStepAssistanceRepository;