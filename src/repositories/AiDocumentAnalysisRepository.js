const BaseRepository = require('./BaseRepository');
const AiDocumentAnalysis = require('../models/AiDocumentAnalysis');

/**
 * AI Document Analysis Repository
 * Handles all database operations for AiDocumentAnalysis model
 */
class AiDocumentAnalysisRepository extends BaseRepository {
  constructor() {
    super(AiDocumentAnalysis);
  }

  /**
   * Find AI document analysis by document ID
   * @param {string} documentId - Document ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
   */
  async findByDocumentId(documentId, options = {}) {
    try {
      return await this.find({ documentId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI document analysis by document ID: ${error.message}`);
    }
  }

  /**
   * Find AI document analysis by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI document analysis by user ID: ${error.message}`);
    }
  }

  /**
   * Find AI document analysis by step execution ID
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
   */
  async findByStepExecutionId(stepExecutionId, options = {}) {
    try {
      return await this.find({ stepExecutionId }, options);
    } catch (error) {
      throw new Error(`Failed to find AI document analysis by step execution ID: ${error.message}`);
    }
  }

  /**
   * Find AI document analysis by analysis type
   * @param {string} analysisType - Analysis type (classification, extraction, validation)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
   */
  async findByAnalysisType(analysisType, options = {}) {
    try {
      return await this.find({ analysisType }, options);
    } catch (error) {
      throw new Error(`Failed to find AI document analysis by analysis type: ${error.message}`);
    }
  }

  /**
   * Find AI document analysis by confidence score range
   * @param {number} minScore - Minimum confidence score
   * @param {number} maxScore - Maximum confidence score
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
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
      throw new Error(`Failed to find AI document analysis by confidence range: ${error.message}`);
    }
  }

  /**
   * Find high confidence AI document analysis
   * @param {number} threshold - Confidence threshold (default: 0.8)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of high confidence AI document analysis records
   */
  async findHighConfidenceAnalysis(threshold = 0.8, options = {}) {
    try {
      return await this.find({
        confidenceScore: { $gte: threshold }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find high confidence AI document analysis: ${error.message}`);
    }
  }

  /**
   * Find AI document analysis by detected categories
   * @param {string} category - Category to search for
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
   */
  async findByDetectedCategory(category, options = {}) {
    try {
      return await this.find({
        detectedCategories: { $in: [category] }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find AI document analysis by detected category: ${error.message}`);
    }
  }

  /**
   * Find recent AI document analysis
   * @param {number} hours - Hours to look back (default: 24)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent AI document analysis records
   */
  async findRecentAnalysis(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        analysisDate: { $gte: cutoffDate }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find recent AI document analysis: ${error.message}`);
    }
  }

  /**
   * Find AI document analysis by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of AI document analysis records
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        analysisDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find AI document analysis by date range: ${error.message}`);
    }
  }

  /**
   * Get latest analysis for document
   * @param {string} documentId - Document ID
   * @param {string} analysisType - Analysis type (optional)
   * @returns {Promise<Object|null>} Latest AI document analysis or null
   */
  async getLatestAnalysisForDocument(documentId, analysisType = null) {
    try {
      const query = { documentId };
      if (analysisType) {
        query.analysisType = analysisType;
      }
      
      return await this.findOne(query, {
        sort: { analysisDate: -1 }
      });
    } catch (error) {
      throw new Error(`Failed to get latest analysis for document: ${error.message}`);
    }
  }

  /**
   * Get analysis statistics by type
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of analysis statistics
   */
  async getAnalysisStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            analysisDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: '$analysisType',
            totalAnalysis: { $sum: 1 },
            averageConfidence: { $avg: '$confidenceScore' },
            maxConfidence: { $max: '$confidenceScore' },
            minConfidence: { $min: '$confidenceScore' },
            highConfidenceCount: {
              $sum: { $cond: [{ $gte: ['$confidenceScore', 0.8] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            highConfidenceRate: {
              $divide: ['$highConfidenceCount', '$totalAnalysis']
            }
          }
        },
        { $sort: { totalAnalysis: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get analysis statistics: ${error.message}`);
    }
  }

  /**
   * Get category detection statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of category detection statistics
   */
  async getCategoryDetectionStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            analysisDate: {
              $gte: startDate,
              $lte: endDate
            },
            analysisType: 'classification'
          }
        },
        { $unwind: '$detectedCategories' },
        {
          $group: {
            _id: '$detectedCategories',
            detectionCount: { $sum: 1 },
            averageConfidence: { $avg: '$confidenceScore' }
          }
        },
        { $sort: { detectionCount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get category detection statistics: ${error.message}`);
    }
  }

  /**
   * Get user analysis summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User analysis summary
   */
  async getUserAnalysisSummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            userId: mongoose.Types.ObjectId(userId),
            analysisDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalAnalysis: { $sum: 1 },
            analysisTypes: { $addToSet: '$analysisType' },
            averageConfidence: { $avg: '$confidenceScore' },
            uniqueDocuments: { $addToSet: '$documentId' },
            highConfidenceAnalysis: {
              $sum: { $cond: [{ $gte: ['$confidenceScore', 0.8] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            uniqueDocumentsCount: { $size: '$uniqueDocuments' },
            highConfidenceRate: {
              $divide: ['$highConfidenceAnalysis', '$totalAnalysis']
            }
          }
        }
      ]);
      
      return result[0] || {
        totalAnalysis: 0,
        analysisTypes: [],
        averageConfidence: 0,
        uniqueDocumentsCount: 0,
        highConfidenceAnalysis: 0,
        highConfidenceRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get user analysis summary: ${error.message}`);
    }
  }

  /**
   * Find documents needing re-analysis
   * @param {number} confidenceThreshold - Confidence threshold below which re-analysis is needed
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents needing re-analysis
   */
  async findDocumentsNeedingReAnalysis(confidenceThreshold = 0.6, options = {}) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            confidenceScore: { $lt: confidenceThreshold }
          }
        },
        {
          $group: {
            _id: '$documentId',
            latestAnalysis: { $last: '$$ROOT' },
            analysisCount: { $sum: 1 },
            averageConfidence: { $avg: '$confidenceScore' }
          }
        },
        {
          $match: {
            analysisCount: { $lt: 3 } // Don't re-analyze if already tried 3+ times
          }
        },
        { $sort: { 'latestAnalysis.analysisDate': -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to find documents needing re-analysis: ${error.message}`);
    }
  }
}

module.exports = AiDocumentAnalysisRepository;