const BaseRepository = require('./BaseRepository');
const LhdnSubmission = require('../models/LhdnSubmission');

/**
 * Repository for LhdnSubmission model
 * Handles CRUD operations and business logic for LHDN submissions
 */
class LhdnSubmissionRepository extends BaseRepository {
  constructor() {
    super(LhdnSubmission);
  }

  /**
   * Find LHDN submissions by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LHDN submissions
   */
  async findByTaxFiling(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, options);
    } catch (error) {
      throw new Error(`Error finding LHDN submissions by tax filing: ${error.message}`);
    }
  }

  /**
   * Find LHDN submissions by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LHDN submissions
   */
  async findByUser(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Error finding LHDN submissions by user: ${error.message}`);
    }
  }

  /**
   * Find LHDN submission by reference number
   * @param {string} lhdnReferenceNumber - LHDN reference number
   * @returns {Promise<Object|null>} LHDN submission or null
   */
  async findByReferenceNumber(lhdnReferenceNumber) {
    try {
      return await this.findOne({ lhdnReferenceNumber });
    } catch (error) {
      throw new Error(`Error finding LHDN submission by reference number: ${error.message}`);
    }
  }

  /**
   * Find LHDN submissions by submission status
   * @param {string} submissionStatus - Submission status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LHDN submissions
   */
  async findBySubmissionStatus(submissionStatus, options = {}) {
    try {
      return await this.find({ submissionStatus }, options);
    } catch (error) {
      throw new Error(`Error finding LHDN submissions by status: ${error.message}`);
    }
  }

  /**
   * Find pending LHDN submissions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending submissions
   */
  async findPending(options = {}) {
    try {
      return await this.find({ submissionStatus: 'pending' }, options);
    } catch (error) {
      throw new Error(`Error finding pending LHDN submissions: ${error.message}`);
    }
  }

  /**
   * Find submitted LHDN submissions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of submitted submissions
   */
  async findSubmitted(options = {}) {
    try {
      return await this.find({ submissionStatus: 'submitted' }, options);
    } catch (error) {
      throw new Error(`Error finding submitted LHDN submissions: ${error.message}`);
    }
  }

  /**
   * Find acknowledged LHDN submissions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of acknowledged submissions
   */
  async findAcknowledged(options = {}) {
    try {
      return await this.find({ submissionStatus: 'acknowledged' }, options);
    } catch (error) {
      throw new Error(`Error finding acknowledged LHDN submissions: ${error.message}`);
    }
  }

  /**
   * Find rejected LHDN submissions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of rejected submissions
   */
  async findRejected(options = {}) {
    try {
      return await this.find({ submissionStatus: 'rejected' }, options);
    } catch (error) {
      throw new Error(`Error finding rejected LHDN submissions: ${error.message}`);
    }
  }

  /**
   * Find LHDN submissions by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} dateField - Date field to filter by ('submittedAt', 'acknowledgedAt')
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LHDN submissions
   */
  async findByDateRange(startDate, endDate, dateField = 'submittedAt', options = {}) {
    try {
      return await this.find({
        [dateField]: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding LHDN submissions by date range: ${error.message}`);
    }
  }

  /**
   * Get LHDN submission statistics by status
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Submission statistics
   */
  async getSubmissionStatsByStatus(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$submissionStatus',
            count: { $sum: 1 },
            avgProcessingTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$acknowledgedAt', null] }, { $ne: ['$submittedAt', null] }] },
                  { $subtract: ['$acknowledgedAt', '$submittedAt'] },
                  null
                ]
              }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting submission statistics: ${error.message}`);
    }
  }

  /**
   * Update submission status
   * @param {string} id - Submission ID
   * @param {string} submissionStatus - New submission status
   * @param {string} statusMessage - Status message (optional)
   * @returns {Promise<Object>} Updated submission
   */
  async updateSubmissionStatus(id, submissionStatus, statusMessage = null) {
    try {
      const updateData = { submissionStatus };
      
      if (statusMessage) {
        updateData.statusMessage = statusMessage;
      }
      
      if (submissionStatus === 'acknowledged') {
        updateData.acknowledgedAt = new Date();
      }
      
      return await this.update(id, updateData);
    } catch (error) {
      throw new Error(`Error updating submission status: ${error.message}`);
    }
  }

  /**
   * Mark submission as submitted
   * @param {string} id - Submission ID
   * @param {Date} submittedAt - Submission date
   * @returns {Promise<Object>} Updated submission
   */
  async markAsSubmitted(id, submittedAt = new Date()) {
    try {
      return await this.update(id, {
        submissionStatus: 'submitted',
        submittedAt
      });
    } catch (error) {
      throw new Error(`Error marking submission as submitted: ${error.message}`);
    }
  }

  /**
   * Mark submission as acknowledged
   * @param {string} id - Submission ID
   * @param {Date} acknowledgedAt - Acknowledgment date
   * @param {Object} responseData - Response data from LHDN
   * @returns {Promise<Object>} Updated submission
   */
  async markAsAcknowledged(id, acknowledgedAt = new Date(), responseData = {}) {
    try {
      return await this.update(id, {
        submissionStatus: 'acknowledged',
        acknowledgedAt,
        responseData
      });
    } catch (error) {
      throw new Error(`Error marking submission as acknowledged: ${error.message}`);
    }
  }

  /**
   * Mark submission as rejected
   * @param {string} id - Submission ID
   * @param {string} statusMessage - Rejection reason
   * @param {Object} responseData - Response data from LHDN
   * @returns {Promise<Object>} Updated submission
   */
  async markAsRejected(id, statusMessage, responseData = {}) {
    try {
      return await this.update(id, {
        submissionStatus: 'rejected',
        statusMessage,
        responseData
      });
    } catch (error) {
      throw new Error(`Error marking submission as rejected: ${error.message}`);
    }
  }

  /**
   * Update response data
   * @param {string} id - Submission ID
   * @param {Object} responseData - Response data
   * @returns {Promise<Object>} Updated submission
   */
  async updateResponseData(id, responseData) {
    try {
      return await this.update(id, { responseData });
    } catch (error) {
      throw new Error(`Error updating response data: ${error.message}`);
    }
  }

  /**
   * Get recent submissions for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of submissions to return
   * @returns {Promise<Array>} Array of recent submissions
   */
  async findRecentByUser(userId, limit = 10) {
    try {
      return await this.find(
        { userId: this.toObjectId(userId) },
        {
          limit,
          sort: { submittedAt: -1, createdAt: -1 }
        }
      );
    } catch (error) {
      throw new Error(`Error finding recent submissions: ${error.message}`);
    }
  }

  /**
   * Get submission processing metrics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Processing metrics
   */
  async getProcessingMetrics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            submittedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalSubmissions: { $sum: 1 },
            acknowledgedSubmissions: {
              $sum: { $cond: [{ $eq: ['$submissionStatus', 'acknowledged'] }, 1, 0] }
            },
            rejectedSubmissions: {
              $sum: { $cond: [{ $eq: ['$submissionStatus', 'rejected'] }, 1, 0] }
            },
            pendingSubmissions: {
              $sum: { $cond: [{ $eq: ['$submissionStatus', 'pending'] }, 1, 0] }
            },
            avgProcessingTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$acknowledgedAt', null] }, { $ne: ['$submittedAt', null] }] },
                  { $subtract: ['$acknowledgedAt', '$submittedAt'] },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            successRate: {
              $cond: [
                { $gt: ['$totalSubmissions', 0] },
                { $multiply: [{ $divide: ['$acknowledgedSubmissions', '$totalSubmissions'] }, 100] },
                0
              ]
            },
            rejectionRate: {
              $cond: [
                { $gt: ['$totalSubmissions', 0] },
                { $multiply: [{ $divide: ['$rejectedSubmissions', '$totalSubmissions'] }, 100] },
                0
              ]
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalSubmissions: 0,
        acknowledgedSubmissions: 0,
        rejectedSubmissions: 0,
        pendingSubmissions: 0,
        avgProcessingTime: null,
        successRate: 0,
        rejectionRate: 0
      };
    } catch (error) {
      throw new Error(`Error getting processing metrics: ${error.message}`);
    }
  }

  /**
   * Get submission trends by date
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} groupBy - Group by period ('day', 'week', 'month')
   * @returns {Promise<Array>} Submission trends
   */
  async getSubmissionTrends(startDate, endDate, groupBy = 'day') {
    try {
      let dateFormat;
      switch (groupBy) {
        case 'week':
          dateFormat = { $dateToString: { format: '%Y-%U', date: '$submittedAt' } };
          break;
        case 'month':
          dateFormat = { $dateToString: { format: '%Y-%m', date: '$submittedAt' } };
          break;
        default:
          dateFormat = { $dateToString: { format: '%Y-%m-%d', date: '$submittedAt' } };
      }
      
      return await this.model.aggregate([
        {
          $match: {
            submittedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: dateFormat,
            count: { $sum: 1 },
            acknowledgedCount: {
              $sum: { $cond: [{ $eq: ['$submissionStatus', 'acknowledged'] }, 1, 0] }
            },
            rejectedCount: {
              $sum: { $cond: [{ $eq: ['$submissionStatus', 'rejected'] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting submission trends: ${error.message}`);
    }
  }

  /**
   * Find submissions requiring retry
   * @param {number} maxRetries - Maximum retry attempts
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of submissions requiring retry
   */
  async findRequiringRetry(maxRetries = 3, options = {}) {
    try {
      return await this.find({
        submissionStatus: 'rejected',
        'responseData.retryCount': { $lt: maxRetries }
      }, options);
    } catch (error) {
      throw new Error(`Error finding submissions requiring retry: ${error.message}`);
    }
  }

  /**
   * Generate unique LHDN reference number
   * @param {string} prefix - Reference number prefix
   * @returns {Promise<string>} Unique reference number
   */
  async generateReferenceNumber(prefix = 'LHDN') {
    try {
      let referenceNumber;
      let isUnique = false;
      let attempts = 0;
      const maxAttempts = 10;
      
      while (!isUnique && attempts < maxAttempts) {
        const timestamp = Date.now();
        const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        referenceNumber = `${prefix}-${timestamp}-${random}`;
        
        const existing = await this.findByReferenceNumber(referenceNumber);
        isUnique = !existing;
        attempts++;
      }
      
      if (!isUnique) {
        throw new Error('Unable to generate unique LHDN reference number');
      }
      
      return referenceNumber;
    } catch (error) {
      throw new Error(`Error generating reference number: ${error.message}`);
    }
  }
}

module.exports = LhdnSubmissionRepository;