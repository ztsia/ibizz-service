const BaseRepository = require('./BaseRepository');
const CreditTransaction = require('../models/CreditTransaction');

/**
 * Repository for CreditTransaction model
 * Handles CRUD operations and business logic for credit transactions
 */
class CreditTransactionRepository extends BaseRepository {
  constructor() {
    super(CreditTransaction);
  }

  /**
   * Find credit transactions by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit transactions
   */
  async findByUser(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Error finding credit transactions by user: ${error.message}`);
    }
  }

  /**
   * Find credit transactions by transaction type
   * @param {string} transactionType - Transaction type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit transactions
   */
  async findByTransactionType(transactionType, options = {}) {
    try {
      return await this.find({ transactionType }, options);
    } catch (error) {
      throw new Error(`Error finding credit transactions by type: ${error.message}`);
    }
  }

  /**
   * Find credit transactions by status
   * @param {string} status - Transaction status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit transactions
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Error finding credit transactions by status: ${error.message}`);
    }
  }

  /**
   * Find credit transactions by reference number
   * @param {string} referenceNumber - Reference number
   * @returns {Promise<Object|null>} Credit transaction or null
   */
  async findByReferenceNumber(referenceNumber) {
    try {
      return await this.findOne({ referenceNumber });
    } catch (error) {
      throw new Error(`Error finding credit transaction by reference number: ${error.message}`);
    }
  }

  /**
   * Find credit transactions by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit transactions
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        transactionDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding credit transactions by date range: ${error.message}`);
    }
  }

  /**
   * Find pending credit transactions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending credit transactions
   */
  async findPending(options = {}) {
    try {
      return await this.find({ status: 'pending' }, options);
    } catch (error) {
      throw new Error(`Error finding pending credit transactions: ${error.message}`);
    }
  }

  /**
   * Find completed credit transactions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of completed credit transactions
   */
  async findCompleted(options = {}) {
    try {
      return await this.find({ status: 'completed' }, options);
    } catch (error) {
      throw new Error(`Error finding completed credit transactions: ${error.message}`);
    }
  }

  /**
   * Calculate total transaction amount for a user
   * @param {string} userId - User ID
   * @param {string} transactionType - Transaction type (optional)
   * @param {string} status - Transaction status (optional)
   * @returns {Promise<number>} Total transaction amount
   */
  async calculateTotalAmount(userId, transactionType = null, status = null) {
    try {
      const matchStage = { userId: this.toObjectId(userId) };
      if (transactionType) matchStage.transactionType = transactionType;
      if (status) matchStage.status = status;
      
      const result = await this.model.aggregate([
        { $match: matchStage },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      throw new Error(`Error calculating total transaction amount: ${error.message}`);
    }
  }

  /**
   * Get transaction statistics by type
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Transaction statistics
   */
  async getTransactionStatsByType(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$transactionType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            averageAmount: { $avg: '$amount' },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            pendingCount: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            }
          }
        },
        { $sort: { totalAmount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting transaction statistics: ${error.message}`);
    }
  }

  /**
   * Get transaction statistics by status
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Transaction statistics by status
   */
  async getTransactionStatsByStatus(userId = null) {
    try {
      const matchStage = userId ? { userId: this.toObjectId(userId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            averageAmount: { $avg: '$amount' }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting transaction statistics by status: ${error.message}`);
    }
  }

  /**
   * Update transaction status
   * @param {string} id - Transaction ID
   * @param {string} status - New status
   * @returns {Promise<Object>} Updated transaction
   */
  async updateStatus(id, status) {
    try {
      return await this.update(id, { status });
    } catch (error) {
      throw new Error(`Error updating transaction status: ${error.message}`);
    }
  }

  /**
   * Update payment details
   * @param {string} id - Transaction ID
   * @param {Object} paymentDetails - Payment details
   * @returns {Promise<Object>} Updated transaction
   */
  async updatePaymentDetails(id, paymentDetails) {
    try {
      return await this.update(id, { paymentDetails });
    } catch (error) {
      throw new Error(`Error updating payment details: ${error.message}`);
    }
  }

  /**
   * Get recent transactions for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of transactions to return
   * @returns {Promise<Array>} Array of recent transactions
   */
  async findRecentByUser(userId, limit = 10) {
    try {
      return await this.find(
        { userId: this.toObjectId(userId) },
        {
          limit,
          sort: { transactionDate: -1, createdAt: -1 }
        }
      );
    } catch (error) {
      throw new Error(`Error finding recent transactions: ${error.message}`);
    }
  }

  /**
   * Get transaction trends by date
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} groupBy - Group by period ('day', 'week', 'month')
   * @returns {Promise<Array>} Transaction trends
   */
  async getTransactionTrends(startDate, endDate, groupBy = 'day') {
    try {
      let dateFormat;
      switch (groupBy) {
        case 'week':
          dateFormat = { $dateToString: { format: '%Y-%U', date: '$transactionDate' } };
          break;
        case 'month':
          dateFormat = { $dateToString: { format: '%Y-%m', date: '$transactionDate' } };
          break;
        default:
          dateFormat = { $dateToString: { format: '%Y-%m-%d', date: '$transactionDate' } };
      }
      
      return await this.model.aggregate([
        {
          $match: {
            transactionDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: dateFormat,
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            averageAmount: { $avg: '$amount' },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting transaction trends: ${error.message}`);
    }
  }

  /**
   * Find failed transactions for retry
   * @param {number} daysOld - Number of days old
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of failed transactions
   */
  async findFailedForRetry(daysOld = 1, options = {}) {
    try {
      const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000));
      
      return await this.find({
        status: 'failed',
        transactionDate: { $gte: cutoffDate }
      }, options);
    } catch (error) {
      throw new Error(`Error finding failed transactions for retry: ${error.message}`);
    }
  }

  /**
   * Generate unique reference number
   * @param {string} prefix - Reference number prefix
   * @returns {Promise<string>} Unique reference number
   */
  async generateReferenceNumber(prefix = 'CT') {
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
        throw new Error('Unable to generate unique reference number');
      }
      
      return referenceNumber;
    } catch (error) {
      throw new Error(`Error generating reference number: ${error.message}`);
    }
  }

  /**
   * Get monthly transaction summary
   * @param {string} userId - User ID
   * @param {number} year - Year
   * @param {number} month - Month (1-12)
   * @returns {Promise<Object>} Monthly summary
   */
  async getMonthlyTransactionSummary(userId, year, month) {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);
      
      const result = await this.model.aggregate([
        {
          $match: {
            userId: this.toObjectId(userId),
            transactionDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalTransactions: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            completedTransactions: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            completedAmount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$amount', 0] }
            },
            pendingTransactions: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            },
            failedTransactions: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalTransactions: 0,
        totalAmount: 0,
        completedTransactions: 0,
        completedAmount: 0,
        pendingTransactions: 0,
        failedTransactions: 0
      };
    } catch (error) {
      throw new Error(`Error getting monthly transaction summary: ${error.message}`);
    }
  }
}

module.exports = CreditTransactionRepository;