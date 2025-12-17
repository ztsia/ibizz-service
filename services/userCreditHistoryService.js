const UserCreditHistoryRepository = require('../repositories/UserCreditHistoryRepository');
const UserRepository = require('../repositories/UserRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');
const mongoose = require('mongoose');
const ExcelJS = require('exceljs');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const fs = require('fs');
const path = require('path');

/**
 * User Credit History Service
 * Handles business logic for user credit history operations
 */
class UserCreditHistoryService {
  constructor() {
    this.userCreditHistoryRepository = new UserCreditHistoryRepository();
    this.userRepository = new UserRepository();
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all user credit histories with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated credit histories
   */
  async getAllCreditHistories(filters = {}, options = {}) {
    try {
      const creditHistories = await this.userCreditHistoryRepository.findWithPagination(filters, options);
      
      // Populate user information
      for (let history of creditHistories.docs) {
        if (history.userId) {
          const user = await this.userRepository.findById(history.userId);
          history.user = user ? {
            id: user._id,
            name: user.name,
            email: user.email
          } : null;
        }
      }
      
      return creditHistories;
    } catch (error) {
      throw new Error(`Error retrieving credit histories: ${error.message}`);
    }
  }

  /**
   * Get user credit history by ID
   * @param {string} id - Credit history ID
   * @returns {Promise<Object|null>} Credit history object
   */
  async getCreditHistoryById(id) {
    try {
      const creditHistory = await this.userCreditHistoryRepository.findById(id);
      if (!creditHistory) {
        return null;
      }

      // Populate user information
      if (creditHistory.userId) {
        const user = await this.userRepository.findById(creditHistory.userId);
        creditHistory.user = user ? {
          id: user._id,
          name: user.name,
          email: user.email
        } : null;
      }

      return creditHistory;
    } catch (error) {
      throw new Error(`Error retrieving credit history: ${error.message}`);
    }
  }

  /**
   * Create new user credit history
   * @param {Object} creditHistoryData - Credit history data
   * @returns {Promise<Object>} Created credit history
   */
  async createCreditHistory(creditHistoryData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(creditHistoryData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Calculate running balance
      const lastHistory = await this.userCreditHistoryRepository.findOne(
        { userId: creditHistoryData.userId },
        { sort: { createdAt: -1 } }
      );
      
      const previousBalance = lastHistory ? lastHistory.runningBalance : 0;
      const amount = creditHistoryData.amount;
      const isCredit = ['credit', 'transfer_in', 'refund', 'bonus'].includes(creditHistoryData.transactionType);
      
      creditHistoryData.runningBalance = isCredit ? 
        previousBalance + amount : 
        previousBalance - amount;

      // Validate sufficient balance for debit transactions
      if (!isCredit && creditHistoryData.runningBalance < 0) {
        throw new Error('Insufficient credit balance');
      }

      const creditHistory = await this.userCreditHistoryRepository.create(creditHistoryData);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: creditHistoryData.createdBy,
        action: 'CREATE_CREDIT_HISTORY',
        resource: 'UserCreditHistory',
        resourceId: creditHistory._id,
        details: {
          userId: creditHistoryData.userId,
          transactionType: creditHistoryData.transactionType,
          amount: creditHistoryData.amount,
          runningBalance: creditHistory.runningBalance
        }
      });

      return creditHistory;
    } catch (error) {
      throw new Error(`Error creating credit history: ${error.message}`);
    }
  }

  /**
   * Update user credit history
   * @param {string} id - Credit history ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated credit history
   */
  async updateCreditHistory(id, updateData) {
    try {
      const existingHistory = await this.userCreditHistoryRepository.findById(id);
      if (!existingHistory) {
        return null;
      }

      // Recalculate running balance if amount or transaction type changed
      if (updateData.amount !== undefined || updateData.transactionType !== undefined) {
        const amount = updateData.amount || existingHistory.amount;
        const transactionType = updateData.transactionType || existingHistory.transactionType;
        const isCredit = ['credit', 'transfer_in', 'refund', 'bonus'].includes(transactionType);
        
        // Get previous balance (before this transaction)
        const previousHistory = await this.userCreditHistoryRepository.findOne(
          { 
            userId: existingHistory.userId,
            createdAt: { $lt: existingHistory.createdAt }
          },
          { sort: { createdAt: -1 } }
        );
        
        const previousBalance = previousHistory ? previousHistory.runningBalance : 0;
        updateData.runningBalance = isCredit ? 
          previousBalance + amount : 
          previousBalance - amount;

        // Validate sufficient balance for debit transactions
        if (!isCredit && updateData.runningBalance < 0) {
          throw new Error('Insufficient credit balance');
        }
      }

      const creditHistory = await this.userCreditHistoryRepository.update(id, updateData);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: updateData.updatedBy,
        action: 'UPDATE_CREDIT_HISTORY',
        resource: 'UserCreditHistory',
        resourceId: id,
        details: {
          changes: updateData,
          previousData: existingHistory
        }
      });

      return creditHistory;
    } catch (error) {
      throw new Error(`Error updating credit history: ${error.message}`);
    }
  }

  /**
   * Delete user credit history
   * @param {string} id - Credit history ID
   * @returns {Promise<Object|null>} Deleted credit history
   */
  async deleteCreditHistory(id) {
    try {
      const creditHistory = await this.userCreditHistoryRepository.findById(id);
      if (!creditHistory) {
        return null;
      }

      await this.userCreditHistoryRepository.delete(id);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: creditHistory.updatedBy,
        action: 'DELETE_CREDIT_HISTORY',
        resource: 'UserCreditHistory',
        resourceId: id,
        details: {
          deletedData: creditHistory
        }
      });

      return creditHistory;
    } catch (error) {
      throw new Error(`Error deleting credit history: ${error.message}`);
    }
  }

  /**
   * Get credit histories by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} User's credit histories
   */
  async getCreditHistoriesByUser(userId, filters = {}, options = {}) {
    try {
      const userFilters = { ...filters, userId };
      const creditHistories = await this.userCreditHistoryRepository.findWithPagination(userFilters, options);
      
      return creditHistories;
    } catch (error) {
      throw new Error(`Error retrieving user credit histories: ${error.message}`);
    }
  }

  /**
   * Get user credit balance
   * @param {string} userId - User ID
   * @returns {Promise<Object>} User's credit balance information
   */
  async getUserCreditBalance(userId) {
    try {
      // Get latest credit history for running balance
      const latestHistory = await this.userCreditHistoryRepository.findOne(
        { userId },
        { sort: { createdAt: -1 } }
      );
      
      const currentBalance = latestHistory ? latestHistory.runningBalance : 0;
      
      // Get total credits and debits
      const creditTotal = await this.userCreditHistoryRepository.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            transactionType: { $in: ['credit', 'transfer_in', 'refund', 'bonus'] }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]);
      
      const debitTotal = await this.userCreditHistoryRepository.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            transactionType: { $in: ['debit', 'transfer_out', 'purchase', 'penalty'] }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]);
      
      // Get expiring credits
      const expiringCredits = await this.userCreditHistoryRepository.find({
        userId,
        transactionType: { $in: ['credit', 'transfer_in', 'refund', 'bonus'] },
        expiryDate: {
          $gte: new Date(),
          $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // Next 30 days
        }
      });
      
      return {
        currentBalance,
        totalCredits: creditTotal[0]?.total || 0,
        totalDebits: debitTotal[0]?.total || 0,
        expiringCredits: expiringCredits.reduce((sum, credit) => sum + credit.amount, 0),
        expiringCreditsCount: expiringCredits.length,
        lastTransaction: latestHistory
      };
    } catch (error) {
      throw new Error(`Error retrieving user credit balance: ${error.message}`);
    }
  }

  /**
   * Add credits to user
   * @param {string} userId - User ID
   * @param {number} amount - Credit amount
   * @param {string} description - Transaction description
   * @param {string} referenceId - Reference ID
   * @param {string} createdBy - User who created the transaction
   * @returns {Promise<Object>} Created credit history
   */
  async addCredits(userId, amount, description, referenceId, createdBy) {
    try {
      const creditHistoryData = {
        userId,
        transactionType: 'credit',
        amount,
        description,
        referenceId,
        createdBy
      };
      
      return await this.createCreditHistory(creditHistoryData);
    } catch (error) {
      throw new Error(`Error adding credits: ${error.message}`);
    }
  }

  /**
   * Deduct credits from user
   * @param {string} userId - User ID
   * @param {number} amount - Debit amount
   * @param {string} description - Transaction description
   * @param {string} referenceId - Reference ID
   * @param {string} createdBy - User who created the transaction
   * @returns {Promise<Object>} Created credit history
   */
  async deductCredits(userId, amount, description, referenceId, createdBy) {
    try {
      const creditHistoryData = {
        userId,
        transactionType: 'debit',
        amount,
        description,
        referenceId,
        createdBy
      };
      
      return await this.createCreditHistory(creditHistoryData);
    } catch (error) {
      throw new Error(`Error deducting credits: ${error.message}`);
    }
  }

  /**
   * Transfer credits between users
   * @param {string} fromUserId - Source user ID
   * @param {string} toUserId - Destination user ID
   * @param {number} amount - Transfer amount
   * @param {string} description - Transaction description
   * @param {string} createdBy - User who created the transaction
   * @returns {Promise<Object>} Transfer result
   */
  async transferCredits(fromUserId, toUserId, amount, description, createdBy) {
    const session = await mongoose.startSession();
    
    try {
      await session.withTransaction(async () => {
        // Check if both users exist
        const fromUser = await this.userRepository.findById(fromUserId);
        const toUser = await this.userRepository.findById(toUserId);
        
        if (!fromUser || !toUser) {
          throw new Error('One or both users not found');
        }
        
        // Check if source user has sufficient balance
        const fromUserBalance = await this.getUserCreditBalance(fromUserId);
        if (fromUserBalance.currentBalance < amount) {
          throw new Error('Insufficient credit balance for transfer');
        }
        
        // Create debit transaction for source user
        const debitTransaction = await this.createCreditHistory({
          userId: fromUserId,
          transactionType: 'transfer_out',
          amount,
          description: `Transfer to ${toUser.name}: ${description}`,
          referenceId: `TRANSFER_${Date.now()}`,
          createdBy
        });
        
        // Create credit transaction for destination user
        const creditTransaction = await this.createCreditHistory({
          userId: toUserId,
          transactionType: 'transfer_in',
          amount,
          description: `Transfer from ${fromUser.name}: ${description}`,
          referenceId: debitTransaction.referenceId,
          createdBy
        });
        
        return {
          debitTransaction,
          creditTransaction,
          transferAmount: amount,
          fromUser: {
            id: fromUser._id,
            name: fromUser.name,
            newBalance: fromUserBalance.currentBalance - amount
          },
          toUser: {
            id: toUser._id,
            name: toUser.name,
            newBalance: (await this.getUserCreditBalance(toUserId)).currentBalance
          }
        };
      });
    } catch (error) {
      throw new Error(`Error transferring credits: ${error.message}`);
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get credit usage statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Grouping period
   * @returns {Promise<Object>} Credit statistics
   */
  async getCreditStats(filters = {}, groupBy = 'day') {
    try {
      const groupByFormat = {
        hour: { $dateToString: { format: '%Y-%m-%d %H:00', date: '$createdAt' } },
        day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        week: { $dateToString: { format: '%Y-W%U', date: '$createdAt' } },
        month: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }
      };
      
      const stats = await this.userCreditHistoryRepository.aggregate([
        { $match: filters },
        {
          $group: {
            _id: {
              period: groupByFormat[groupBy],
              transactionType: '$transactionType'
            },
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            avgAmount: { $avg: '$amount' }
          }
        },
        {
          $group: {
            _id: '$_id.period',
            transactions: {
              $push: {
                type: '$_id.transactionType',
                count: '$count',
                totalAmount: '$totalAmount',
                avgAmount: '$avgAmount'
              }
            },
            totalTransactions: { $sum: '$count' },
            totalAmount: { $sum: '$totalAmount' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      
      // Get overall statistics
      const overallStats = await this.userCreditHistoryRepository.aggregate([
        { $match: filters },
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
        periodStats: stats,
        overallStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Error retrieving credit statistics: ${error.message}`);
    }
  }

  /**
   * Get top credit users
   * @param {number} limit - Number of top users
   * @param {string} period - Time period
   * @param {string} type - Type of ranking (balance, earned, spent)
   * @returns {Promise<Array>} Top credit users
   */
  async getTopCreditUsers(limit = 10, period = 'month', type = 'balance') {
    try {
      let matchCondition = {};
      
      // Set date filter based on period
      const now = new Date();
      switch (period) {
        case 'day':
          matchCondition.createdAt = { $gte: new Date(now.setHours(0, 0, 0, 0)) };
          break;
        case 'week':
          const weekStart = new Date(now.setDate(now.getDate() - now.getDay()));
          matchCondition.createdAt = { $gte: weekStart };
          break;
        case 'month':
          matchCondition.createdAt = { $gte: new Date(now.getFullYear(), now.getMonth(), 1) };
          break;
        case 'year':
          matchCondition.createdAt = { $gte: new Date(now.getFullYear(), 0, 1) };
          break;
      }
      
      let pipeline = [];
      
      if (type === 'balance') {
        // Get current balance for each user
        pipeline = [
          {
            $group: {
              _id: '$userId',
              latestTransaction: { $last: '$$ROOT' }
            }
          },
          {
            $replaceRoot: { newRoot: '$latestTransaction' }
          },
          { $sort: { runningBalance: -1 } },
          { $limit: limit }
        ];
      } else {
        // Set transaction type filter
        if (type === 'earned') {
          matchCondition.transactionType = { $in: ['credit', 'transfer_in', 'refund', 'bonus'] };
        } else if (type === 'spent') {
          matchCondition.transactionType = { $in: ['debit', 'transfer_out', 'purchase', 'penalty'] };
        }
        
        pipeline = [
          { $match: matchCondition },
          {
            $group: {
              _id: '$userId',
              totalAmount: { $sum: '$amount' },
              transactionCount: { $sum: 1 }
            }
          },
          { $sort: { totalAmount: -1 } },
          { $limit: limit }
        ];
      }
      
      const topUsers = await this.userCreditHistoryRepository.aggregate(pipeline);
      
      // Populate user information
      for (let userStat of topUsers) {
        const userId = userStat._id || userStat.userId;
        const user = await this.userRepository.findById(userId);
        userStat.user = user ? {
          id: user._id,
          name: user.name,
          email: user.email
        } : null;
      }
      
      return topUsers;
    } catch (error) {
      throw new Error(`Error retrieving top credit users: ${error.message}`);
    }
  }

  /**
   * Get credit transaction summary for user
   * @param {string} userId - User ID
   * @param {string} period - Time period
   * @returns {Promise<Object>} Credit summary
   */
  async getCreditSummary(userId, period = 'month') {
    try {
      let matchCondition = { userId: new mongoose.Types.ObjectId(userId) };
      
      // Set date filter based on period
      const now = new Date();
      switch (period) {
        case 'day':
          matchCondition.createdAt = { $gte: new Date(now.setHours(0, 0, 0, 0)) };
          break;
        case 'week':
          const weekStart = new Date(now.setDate(now.getDate() - now.getDay()));
          matchCondition.createdAt = { $gte: weekStart };
          break;
        case 'month':
          matchCondition.createdAt = { $gte: new Date(now.getFullYear(), now.getMonth(), 1) };
          break;
        case 'year':
          matchCondition.createdAt = { $gte: new Date(now.getFullYear(), 0, 1) };
          break;
      }
      
      const summary = await this.userCreditHistoryRepository.aggregate([
        { $match: matchCondition },
        {
          $group: {
            _id: '$transactionType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);
      
      // Get current balance
      const balance = await this.getUserCreditBalance(userId);
      
      // Format summary
      const formattedSummary = {
        period,
        currentBalance: balance.currentBalance,
        transactions: {},
        totalTransactions: 0,
        totalCredits: 0,
        totalDebits: 0
      };
      
      summary.forEach(item => {
        formattedSummary.transactions[item._id] = {
          count: item.count,
          totalAmount: item.totalAmount
        };
        formattedSummary.totalTransactions += item.count;
        
        if (['credit', 'transfer_in', 'refund', 'bonus'].includes(item._id)) {
          formattedSummary.totalCredits += item.totalAmount;
        } else {
          formattedSummary.totalDebits += item.totalAmount;
        }
      });
      
      return formattedSummary;
    } catch (error) {
      throw new Error(`Error retrieving credit summary: ${error.message}`);
    }
  }

  /**
   * Export credit history
   * @param {Object} filters - Filter criteria
   * @param {string} format - Export format (csv, excel, json)
   * @returns {Promise<Object>} Export data
   */
  async exportCreditHistory(filters = {}, format = 'csv') {
    try {
      const creditHistories = await this.userCreditHistoryRepository.find(filters, {
        sort: { createdAt: -1 }
      });
      
      if (creditHistories.length === 0) {
        return null;
      }
      
      // Populate user information
      for (let history of creditHistories) {
        if (history.userId) {
          const user = await this.userRepository.findById(history.userId);
          history.userName = user ? user.name : 'Unknown User';
          history.userEmail = user ? user.email : 'Unknown Email';
        }
      }
      
      const exportData = creditHistories.map(history => ({
        id: history._id,
        userId: history.userId,
        userName: history.userName,
        userEmail: history.userEmail,
        transactionType: history.transactionType,
        amount: history.amount,
        runningBalance: history.runningBalance,
        description: history.description,
        referenceId: history.referenceId,
        expiryDate: history.expiryDate,
        createdAt: history.createdAt,
        updatedAt: history.updatedAt
      }));
      
      if (format === 'json') {
        return {
          buffer: Buffer.from(JSON.stringify(exportData, null, 2)),
          filename: `credit_history_${Date.now()}.json`,
          contentType: 'application/json'
        };
      }
      
      if (format === 'csv') {
        const csvWriter = createCsvWriter({
          path: '',
          header: [
            { id: 'id', title: 'ID' },
            { id: 'userId', title: 'User ID' },
            { id: 'userName', title: 'User Name' },
            { id: 'userEmail', title: 'User Email' },
            { id: 'transactionType', title: 'Transaction Type' },
            { id: 'amount', title: 'Amount' },
            { id: 'runningBalance', title: 'Running Balance' },
            { id: 'description', title: 'Description' },
            { id: 'referenceId', title: 'Reference ID' },
            { id: 'expiryDate', title: 'Expiry Date' },
            { id: 'createdAt', title: 'Created At' },
            { id: 'updatedAt', title: 'Updated At' }
          ]
        });
        
        const csvContent = await csvWriter.writeRecords(exportData);
        return {
          buffer: Buffer.from(csvContent),
          filename: `credit_history_${Date.now()}.csv`,
          contentType: 'text/csv'
        };
      }
      
      if (format === 'excel') {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Credit History');
        
        worksheet.columns = [
          { header: 'ID', key: 'id', width: 25 },
          { header: 'User ID', key: 'userId', width: 25 },
          { header: 'User Name', key: 'userName', width: 20 },
          { header: 'User Email', key: 'userEmail', width: 30 },
          { header: 'Transaction Type', key: 'transactionType', width: 15 },
          { header: 'Amount', key: 'amount', width: 12 },
          { header: 'Running Balance', key: 'runningBalance', width: 15 },
          { header: 'Description', key: 'description', width: 30 },
          { header: 'Reference ID', key: 'referenceId', width: 20 },
          { header: 'Expiry Date', key: 'expiryDate', width: 15 },
          { header: 'Created At', key: 'createdAt', width: 20 },
          { header: 'Updated At', key: 'updatedAt', width: 20 }
        ];
        
        worksheet.addRows(exportData);
        
        const buffer = await workbook.xlsx.writeBuffer();
        return {
          buffer,
          filename: `credit_history_${Date.now()}.xlsx`,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        };
      }
      
      throw new Error('Unsupported export format');
    } catch (error) {
      throw new Error(`Error exporting credit history: ${error.message}`);
    }
  }

  /**
   * Reverse credit transaction
   * @param {string} id - Credit history ID
   * @param {string} reason - Reversal reason
   * @param {string} reversedBy - User who reversed the transaction
   * @returns {Promise<Object>} Reversal result
   */
  async reverseCreditTransaction(id, reason, reversedBy) {
    const session = await mongoose.startSession();
    
    try {
      return await session.withTransaction(async () => {
        const originalTransaction = await this.userCreditHistoryRepository.findById(id);
        if (!originalTransaction) {
          return null;
        }
        
        // Check if already reversed
        if (originalTransaction.isReversed) {
          throw new Error('Transaction has already been reversed');
        }
        
        // Create reverse transaction
        const reverseTransactionType = {
          'credit': 'debit',
          'debit': 'credit',
          'transfer_in': 'transfer_out',
          'transfer_out': 'transfer_in',
          'purchase': 'refund',
          'refund': 'purchase',
          'bonus': 'penalty',
          'penalty': 'bonus'
        };
        
        const reverseTransaction = await this.createCreditHistory({
          userId: originalTransaction.userId,
          transactionType: reverseTransactionType[originalTransaction.transactionType],
          amount: originalTransaction.amount,
          description: `Reversal of transaction ${originalTransaction._id}: ${reason}`,
          referenceId: `REVERSE_${originalTransaction._id}`,
          createdBy: reversedBy,
          originalTransactionId: originalTransaction._id
        });
        
        // Mark original transaction as reversed
        await this.userCreditHistoryRepository.update(id, {
          isReversed: true,
          reversedAt: new Date(),
          reversedBy,
          reversalReason: reason,
          reversalTransactionId: reverseTransaction._id
        });
        
        return {
          originalTransaction,
          reverseTransaction,
          reason
        };
      });
    } catch (error) {
      throw new Error(`Error reversing credit transaction: ${error.message}`);
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get credit expiry report
   * @param {number} days - Days ahead to check for expiry
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Credit expiry report
   */
  async getCreditExpiryReport(days = 30, options = {}) {
    try {
      const expiryDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      
      const filters = {
        transactionType: { $in: ['credit', 'transfer_in', 'refund', 'bonus'] },
        expiryDate: {
          $gte: new Date(),
          $lte: expiryDate
        },
        isReversed: { $ne: true }
      };
      
      const expiringCredits = await this.userCreditHistoryRepository.findWithPagination(filters, options);
      
      // Populate user information and calculate totals
      let totalExpiringAmount = 0;
      for (let credit of expiringCredits.docs) {
        if (credit.userId) {
          const user = await this.userRepository.findById(credit.userId);
          credit.user = user ? {
            id: user._id,
            name: user.name,
            email: user.email
          } : null;
        }
        totalExpiringAmount += credit.amount;
      }
      
      // Get summary by expiry periods
      const summary = await this.userCreditHistoryRepository.aggregate([
        { $match: filters },
        {
          $group: {
            _id: {
              $switch: {
                branches: [
                  {
                    case: { $lte: ['$expiryDate', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)] },
                    then: 'next_7_days'
                  },
                  {
                    case: { $lte: ['$expiryDate', new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)] },
                    then: 'next_14_days'
                  },
                  {
                    case: { $lte: ['$expiryDate', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)] },
                    then: 'next_30_days'
                  }
                ],
                default: 'beyond_30_days'
              }
            },
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);
      
      return {
        ...expiringCredits,
        totalExpiringAmount,
        summary,
        daysAhead: days
      };
    } catch (error) {
      throw new Error(`Error retrieving credit expiry report: ${error.message}`);
    }
  }
}

module.exports = UserCreditHistoryService;