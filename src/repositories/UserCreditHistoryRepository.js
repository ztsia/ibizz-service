const BaseRepository = require('./BaseRepository');
const UserCreditHistory = require('../models/UserCreditHistory');

/**
 * User Credit History Repository
 * Handles all database operations for UserCreditHistory model
 */
class UserCreditHistoryRepository extends BaseRepository {
  constructor() {
    super(UserCreditHistory);
  }

  /**
   * Find credit history by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit history records
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find credit history by user ID: ${error.message}`);
    }
  }

  /**
   * Find credit history by transaction type
   * @param {string} transactionType - Transaction type (credit, debit, status_change)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit history records
   */
  async findByTransactionType(transactionType, options = {}) {
    try {
      return await this.find({ transactionType }, options);
    } catch (error) {
      throw new Error(`Failed to find credit history by transaction type: ${error.message}`);
    }
  }

  /**
   * Find credit history by transaction ID
   * @param {string} transactionId - Transaction ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Credit history record or null
   */
  async findByTransactionId(transactionId, options = {}) {
    try {
      return await this.findOne({ transactionId }, options);
    } catch (error) {
      throw new Error(`Failed to find credit history by transaction ID: ${error.message}`);
    }
  }

  /**
   * Find credit history by amount range
   * @param {number} minAmount - Minimum amount
   * @param {number} maxAmount - Maximum amount
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit history records
   */
  async findByAmountRange(minAmount, maxAmount, options = {}) {
    try {
      return await this.find({
        amount: {
          $gte: minAmount,
          $lte: maxAmount
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find credit history by amount range: ${error.message}`);
    }
  }

  /**
   * Find credit history by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit history records
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find credit history by date range: ${error.message}`);
    }
  }

  /**
   * Find credit history processed by specific user
   * @param {string} processedBy - User ID who processed the transaction
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of credit history records
   */
  async findByProcessedBy(processedBy, options = {}) {
    try {
      return await this.find({ processedBy }, options);
    } catch (error) {
      throw new Error(`Failed to find credit history by processed by: ${error.message}`);
    }
  }

  /**
   * Get user credit summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Object>} Credit summary
   */
  async getUserCreditSummary(userId, startDate = null, endDate = null) {
    try {
      const matchStage = { userId };
      
      if (startDate && endDate) {
        matchStage.createdAt = {
          $gte: startDate,
          $lte: endDate
        };
      }

      const summary = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalTransactions: { $sum: 1 },
            totalCredits: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'credit'] },
                  '$amount',
                  0
                ]
              }
            },
            totalDebits: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'debit'] },
                  '$amount',
                  0
                ]
              }
            },
            creditTransactions: {
              $sum: { $cond: [{ $eq: ['$transactionType', 'credit'] }, 1, 0] }
            },
            debitTransactions: {
              $sum: { $cond: [{ $eq: ['$transactionType', 'debit'] }, 1, 0] }
            },
            statusChanges: {
              $sum: { $cond: [{ $eq: ['$transactionType', 'status_change'] }, 1, 0] }
            },
            currentBalance: { $last: '$balanceAfter' },
            firstTransaction: { $min: '$createdAt' },
            lastTransaction: { $max: '$createdAt' }
          }
        }
      ]);

      const monthlyTrend = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' }
            },
            credits: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'credit'] },
                  '$amount',
                  0
                ]
              }
            },
            debits: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'debit'] },
                  '$amount',
                  0
                ]
              }
            },
            transactionCount: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 12 }
      ]);

      return {
        summary: summary[0] || {
          totalTransactions: 0,
          totalCredits: 0,
          totalDebits: 0,
          creditTransactions: 0,
          debitTransactions: 0,
          statusChanges: 0,
          currentBalance: 0,
          firstTransaction: null,
          lastTransaction: null
        },
        monthlyTrend
      };
    } catch (error) {
      throw new Error(`Failed to get user credit summary: ${error.message}`);
    }
  }

  /**
   * Get credit statistics
   * @param {Object} filters - Optional filters
   * @returns {Promise<Object>} Credit statistics
   */
  async getCreditStats(filters = {}) {
    try {
      const matchStage = { ...filters };
      
      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalTransactions: { $sum: 1 },
            totalCreditsAmount: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'credit'] },
                  '$amount',
                  0
                ]
              }
            },
            totalDebitsAmount: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'debit'] },
                  '$amount',
                  0
                ]
              }
            },
            avgTransactionAmount: { $avg: '$amount' },
            maxTransactionAmount: { $max: '$amount' },
            minTransactionAmount: { $min: '$amount' },
            uniqueUsers: { $addToSet: '$userId' }
          }
        },
        {
          $project: {
            totalTransactions: 1,
            totalCreditsAmount: 1,
            totalDebitsAmount: 1,
            netAmount: { $subtract: ['$totalCreditsAmount', '$totalDebitsAmount'] },
            avgTransactionAmount: 1,
            maxTransactionAmount: 1,
            minTransactionAmount: 1,
            uniqueUsersCount: { $size: '$uniqueUsers' }
          }
        }
      ]);

      const typeStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$transactionType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            avgAmount: { $avg: '$amount' }
          }
        }
      ]);

      return {
        summary: stats[0] || {
          totalTransactions: 0,
          totalCreditsAmount: 0,
          totalDebitsAmount: 0,
          netAmount: 0,
          avgTransactionAmount: 0,
          maxTransactionAmount: 0,
          minTransactionAmount: 0,
          uniqueUsersCount: 0
        },
        typeDistribution: typeStats
      };
    } catch (error) {
      throw new Error(`Failed to get credit statistics: ${error.message}`);
    }
  }

  /**
   * Get top credit users
   * @param {number} limit - Number of top users to return
   * @param {string} period - Period ('month', 'quarter', 'year', 'all')
   * @returns {Promise<Array>} Array of top credit users
   */
  async getTopCreditUsers(limit = 10, period = 'month') {
    try {
      const matchStage = {};
      
      if (period !== 'all') {
        const now = new Date();
        let startDate;
        
        switch (period) {
          case 'month':
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            break;
          case 'quarter':
            const quarter = Math.floor(now.getMonth() / 3);
            startDate = new Date(now.getFullYear(), quarter * 3, 1);
            break;
          case 'year':
            startDate = new Date(now.getFullYear(), 0, 1);
            break;
        }
        
        if (startDate) {
          matchStage.createdAt = { $gte: startDate };
        }
      }

      return await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$userId',
            totalCredits: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'credit'] },
                  '$amount',
                  0
                ]
              }
            },
            totalDebits: {
              $sum: {
                $cond: [
                  { $eq: ['$transactionType', 'debit'] },
                  '$amount',
                  0
                ]
              }
            },
            transactionCount: { $sum: 1 },
            lastTransaction: { $max: '$createdAt' }
          }
        },
        {
          $project: {
            userId: '$_id',
            totalCredits: 1,
            totalDebits: 1,
            netCredits: { $subtract: ['$totalCredits', '$totalDebits'] },
            transactionCount: 1,
            lastTransaction: 1
          }
        },
        { $sort: { totalCredits: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'user'
          }
        },
        { $unwind: '$user' },
        {
          $project: {
            userId: 1,
            userName: { $concat: ['$user.firstName', ' ', '$user.lastName'] },
            userEmail: '$user.email',
            totalCredits: 1,
            totalDebits: 1,
            netCredits: 1,
            transactionCount: 1,
            lastTransaction: 1
          }
        }
      ]);
    } catch (error) {
      throw new Error(`Failed to get top credit users: ${error.message}`);
    }
  }

  /**
   * Create credit transaction record
   * @param {Object} transactionData - Transaction data
   * @returns {Promise<Object>} Created credit history record
   */
  async createCreditTransaction(transactionData) {
    try {
      // Generate unique transaction ID if not provided
      if (!transactionData.transactionId) {
        transactionData.transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      }
      
      return await this.create(transactionData);
    } catch (error) {
      throw new Error(`Failed to create credit transaction: ${error.message}`);
    }
  }

  /**
   * Get recent transactions for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of recent transactions
   * @returns {Promise<Array>} Array of recent transactions
   */
  async getRecentTransactions(userId, limit = 10) {
    try {
      return await this.find({ userId }, {
        sort: { createdAt: -1 },
        limit,
        populate: {
          path: 'processedBy',
          select: 'firstName lastName email'
        }
      });
    } catch (error) {
      throw new Error(`Failed to get recent transactions: ${error.message}`);
    }
  }

  /**
   * Delete old credit history records
   * @param {number} days - Number of days to keep records
   * @returns {Promise<Object>} Delete result
   */
  async deleteOldRecords(days = 365) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.deleteMany({
        createdAt: { $lt: cutoffDate }
      });
    } catch (error) {
      throw new Error(`Failed to delete old records: ${error.message}`);
    }
  }
}

module.exports = UserCreditHistoryRepository;