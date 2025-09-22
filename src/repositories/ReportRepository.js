const BaseRepository = require('./BaseRepository');
const Report = require('../models/Report');

/**
 * Repository for Report model
 * Handles CRUD operations and business logic for reports
 */
class ReportRepository extends BaseRepository {
  constructor() {
    super(Report);
  }

  /**
   * Find reports by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByUser(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Error finding reports by user: ${error.message}`);
    }
  }

  /**
   * Find reports by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding reports by client: ${error.message}`);
    }
  }

  /**
   * Find reports by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByTaxFiling(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, options);
    } catch (error) {
      throw new Error(`Error finding reports by tax filing: ${error.message}`);
    }
  }

  /**
   * Find reports by report type
   * @param {string} reportType - Report type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByReportType(reportType, options = {}) {
    try {
      return await this.find({ reportType }, options);
    } catch (error) {
      throw new Error(`Error finding reports by type: ${error.message}`);
    }
  }

  /**
   * Find reports by status
   * @param {string} status - Report status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Error finding reports by status: ${error.message}`);
    }
  }

  /**
   * Find reports by format
   * @param {string} format - Report format
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByFormat(format, options = {}) {
    try {
      return await this.find({ format }, options);
    } catch (error) {
      throw new Error(`Error finding reports by format: ${error.message}`);
    }
  }

  /**
   * Find completed reports
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of completed reports
   */
  async findCompleted(options = {}) {
    try {
      return await this.find({ status: 'completed' }, options);
    } catch (error) {
      throw new Error(`Error finding completed reports: ${error.message}`);
    }
  }

  /**
   * Find generating reports
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of generating reports
   */
  async findGenerating(options = {}) {
    try {
      return await this.find({ status: 'generating' }, options);
    } catch (error) {
      throw new Error(`Error finding generating reports: ${error.message}`);
    }
  }

  /**
   * Find failed reports
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of failed reports
   */
  async findFailed(options = {}) {
    try {
      return await this.find({ status: 'failed' }, options);
    } catch (error) {
      throw new Error(`Error finding failed reports: ${error.message}`);
    }
  }

  /**
   * Find scheduled reports
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of scheduled reports
   */
  async findScheduled(options = {}) {
    try {
      return await this.find({ isScheduled: true }, options);
    } catch (error) {
      throw new Error(`Error finding scheduled reports: ${error.message}`);
    }
  }

  /**
   * Find reports by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} dateField - Date field to filter by ('generatedAt', 'createdAt')
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async findByDateRange(startDate, endDate, dateField = 'generatedAt', options = {}) {
    try {
      return await this.find({
        [dateField]: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding reports by date range: ${error.message}`);
    }
  }

  /**
   * Get report statistics by type
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Report statistics
   */
  async getReportStatsByType(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$reportType',
            count: { $sum: 1 },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            scheduledCount: {
              $sum: { $cond: [{ $eq: ['$isScheduled', true] }, 1, 0] }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting report statistics: ${error.message}`);
    }
  }

  /**
   * Get report statistics by status
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Report statistics by status
   */
  async getReportStatsByStatus(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgGenerationTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$generatedAt', null] }, { $ne: ['$createdAt', null] }] },
                  { $subtract: ['$generatedAt', '$createdAt'] },
                  null
                ]
              }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting report statistics by status: ${error.message}`);
    }
  }

  /**
   * Update report status
   * @param {string} id - Report ID
   * @param {string} status - New status
   * @param {Date} statusDate - Status change date (optional)
   * @returns {Promise<Object>} Updated report
   */
  async updateStatus(id, status, statusDate = null) {
    try {
      const updateData = { status };
      
      if (status === 'completed' && statusDate) {
        updateData.generatedAt = statusDate;
      }
      
      return await this.update(id, updateData);
    } catch (error) {
      throw new Error(`Error updating report status: ${error.message}`);
    }
  }

  /**
   * Mark report as completed
   * @param {string} id - Report ID
   * @param {string} filePath - Generated file path
   * @param {Date} generatedAt - Generation date
   * @returns {Promise<Object>} Updated report
   */
  async markAsCompleted(id, filePath, generatedAt = new Date()) {
    try {
      return await this.update(id, {
        status: 'completed',
        filePath,
        generatedAt
      });
    } catch (error) {
      throw new Error(`Error marking report as completed: ${error.message}`);
    }
  }

  /**
   * Mark report as failed
   * @param {string} id - Report ID
   * @param {string} errorMessage - Error message
   * @returns {Promise<Object>} Updated report
   */
  async markAsFailed(id, errorMessage) {
    try {
      return await this.update(id, {
        status: 'failed',
        'reportData.errorMessage': errorMessage
      });
    } catch (error) {
      throw new Error(`Error marking report as failed: ${error.message}`);
    }
  }

  /**
   * Update report data
   * @param {string} id - Report ID
   * @param {Object} reportData - Report data
   * @returns {Promise<Object>} Updated report
   */
  async updateReportData(id, reportData) {
    try {
      return await this.update(id, { reportData });
    } catch (error) {
      throw new Error(`Error updating report data: ${error.message}`);
    }
  }

  /**
   * Update report parameters
   * @param {string} id - Report ID
   * @param {Object} reportParameters - Report parameters
   * @returns {Promise<Object>} Updated report
   */
  async updateReportParameters(id, reportParameters) {
    try {
      return await this.update(id, { reportParameters });
    } catch (error) {
      throw new Error(`Error updating report parameters: ${error.message}`);
    }
  }

  /**
   * Get recent reports for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of reports to return
   * @returns {Promise<Array>} Array of recent reports
   */
  async findRecentByUser(userId, limit = 10) {
    try {
      return await this.find(
        { userId: this.toObjectId(userId) },
        {
          limit,
          sort: { generatedAt: -1, createdAt: -1 }
        }
      );
    } catch (error) {
      throw new Error(`Error finding recent reports: ${error.message}`);
    }
  }

  /**
   * Get report generation metrics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Generation metrics
   */
  async getGenerationMetrics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalReports: { $sum: 1 },
            completedReports: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            failedReports: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            generatingReports: {
              $sum: { $cond: [{ $eq: ['$status', 'generating'] }, 1, 0] }
            },
            avgGenerationTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$generatedAt', null] }, { $ne: ['$createdAt', null] }] },
                  { $subtract: ['$generatedAt', '$createdAt'] },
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
                { $gt: ['$totalReports', 0] },
                { $multiply: [{ $divide: ['$completedReports', '$totalReports'] }, 100] },
                0
              ]
            },
            failureRate: {
              $cond: [
                { $gt: ['$totalReports', 0] },
                { $multiply: [{ $divide: ['$failedReports', '$totalReports'] }, 100] },
                0
              ]
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalReports: 0,
        completedReports: 0,
        failedReports: 0,
        generatingReports: 0,
        avgGenerationTime: null,
        successRate: 0,
        failureRate: 0
      };
    } catch (error) {
      throw new Error(`Error getting generation metrics: ${error.message}`);
    }
  }

  /**
   * Get report trends by date
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} groupBy - Group by period ('day', 'week', 'month')
   * @returns {Promise<Array>} Report trends
   */
  async getReportTrends(startDate, endDate, groupBy = 'day') {
    try {
      let dateFormat;
      switch (groupBy) {
        case 'week':
          dateFormat = { $dateToString: { format: '%Y-%U', date: '$createdAt' } };
          break;
        case 'month':
          dateFormat = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
          break;
        default:
          dateFormat = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
      }
      
      return await this.model.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: dateFormat,
            count: { $sum: 1 },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting report trends: ${error.message}`);
    }
  }

  /**
   * Find reports requiring cleanup
   * @param {number} daysOld - Number of days old
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports requiring cleanup
   */
  async findRequiringCleanup(daysOld = 30, options = {}) {
    try {
      const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000));
      
      return await this.find({
        status: 'completed',
        generatedAt: { $lte: cutoffDate },
        filePath: { $exists: true, $ne: null }
      }, options);
    } catch (error) {
      throw new Error(`Error finding reports requiring cleanup: ${error.message}`);
    }
  }

  /**
   * Search reports by name
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of reports
   */
  async searchByName(searchTerm, options = {}) {
    try {
      return await this.find({
        reportName: {
          $regex: searchTerm,
          $options: 'i'
        }
      }, options);
    } catch (error) {
      throw new Error(`Error searching reports by name: ${error.message}`);
    }
  }

  /**
   * Get popular report types
   * @param {number} limit - Number of types to return
   * @returns {Promise<Array>} Array of popular report types
   */
  async getPopularReportTypes(limit = 10) {
    try {
      return await this.model.aggregate([
        {
          $group: {
            _id: '$reportType',
            count: { $sum: 1 },
            lastGenerated: { $max: '$generatedAt' }
          }
        },
        { $sort: { count: -1 } },
        { $limit: limit }
      ]);
    } catch (error) {
      throw new Error(`Error getting popular report types: ${error.message}`);
    }
  }
}

module.exports = ReportRepository;