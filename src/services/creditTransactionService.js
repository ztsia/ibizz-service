const CreditTransactionRepository = require('../repositories/CreditTransactionRepository');
const UserRepository = require('../repositories/UserRepository');
const UserCreditHistoryRepository = require('../repositories/UserCreditHistoryRepository');

/**
 * Credit Transaction Service
 * Business logic for credit transaction operations
 */
class CreditTransactionService {
  constructor() {
    this.creditTransactionRepository = new CreditTransactionRepository();
    this.userRepository = new UserRepository();
    this.userCreditHistoryRepository = new UserCreditHistoryRepository();
  }

  /**
   * Get all credit transactions with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated credit transactions
   */
  async getAllCreditTransactions(filters = {}, options = {}) {
    try {
      return await this.creditTransactionRepository.paginate(filters, {
        ...options,
        populate: [{ path: 'userId', select: 'firstName lastName email' }]
      });
    } catch (error) {
      throw new Error(`Failed to get credit transactions: ${error.message}`);
    }
  }

  /**
   * Get credit transaction by ID
   * @param {string} id - Transaction ID
   * @returns {Promise<Object|null>} Credit transaction or null
   */
  async getCreditTransactionById(id) {
    try {
      return await this.creditTransactionRepository.findById(id, {
        populate: [{ path: 'userId', select: 'firstName lastName email creditBalance' }]
      });
    } catch (error) {
      throw new Error(`Failed to get credit transaction: ${error.message}`);
    }
  }

  /**
   * Create new credit transaction
   * @param {Object} transactionData - Transaction data
   * @returns {Promise<Object>} Created credit transaction
   */
  async createCreditTransaction(transactionData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(transactionData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Generate reference number if not provided
      if (!transactionData.referenceNumber) {
        transactionData.referenceNumber = this.generateReferenceNumber();
      }

      // Set default values
      const transactionDefaults = {
        status: 'pending',
        transactionDate: new Date(),
        currency: transactionData.currency || 'MYR'
      };

      const transaction = await this.creditTransactionRepository.create({
        ...transactionDefaults,
        ...transactionData
      });

      // Auto-process certain transaction types
      if (transactionData.transactionType === 'bonus' || transactionData.transactionType === 'penalty') {
        await this.processCreditTransaction(transaction._id, transactionData.createdBy);
      }

      return transaction;
    } catch (error) {
      throw new Error(`Failed to create credit transaction: ${error.message}`);
    }
  }

  /**
   * Update credit transaction
   * @param {string} id - Transaction ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated credit transaction
   */
  async updateCreditTransaction(id, updateData) {
    try {
      // Check if transaction exists and is not completed
      const existingTransaction = await this.creditTransactionRepository.findById(id);
      if (!existingTransaction) {
        throw new Error('Credit transaction not found');
      }

      if (existingTransaction.status === 'completed') {
        throw new Error('Cannot update completed transaction');
      }

      // Validate user exists if being updated
      if (updateData.userId) {
        const user = await this.userRepository.findById(updateData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      return await this.creditTransactionRepository.update(id, updateData);
    } catch (error) {
      throw new Error(`Failed to update credit transaction: ${error.message}`);
    }
  }

  /**
   * Delete credit transaction
   * @param {string} id - Transaction ID
   * @returns {Promise<Object|null>} Deleted credit transaction
   */
  async deleteCreditTransaction(id) {
    try {
      // Check if transaction can be deleted
      const transaction = await this.creditTransactionRepository.findById(id);
      if (!transaction) {
        throw new Error('Credit transaction not found');
      }

      if (transaction.status === 'completed') {
        throw new Error('Cannot delete completed transaction');
      }

      return await this.creditTransactionRepository.delete(id);
    } catch (error) {
      throw new Error(`Failed to delete credit transaction: ${error.message}`);
    }
  }

  /**
   * Get credit transactions by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated credit transactions
   */
  async getCreditTransactionsByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.creditTransactionRepository.paginate(combinedFilters, options);
    } catch (error) {
      throw new Error(`Failed to get user credit transactions: ${error.message}`);
    }
  }

  /**
   * Process credit transaction
   * @param {string} id - Transaction ID
   * @param {string} processedBy - User ID who processed the transaction
   * @returns {Promise<Object|null>} Processed transaction
   */
  async processCreditTransaction(id, processedBy) {
    try {
      const transaction = await this.creditTransactionRepository.findById(id);
      if (!transaction) {
        throw new Error('Credit transaction not found');
      }

      if (transaction.status !== 'pending') {
        throw new Error('Transaction is not in pending status');
      }

      const user = await this.userRepository.findById(transaction.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Process the transaction based on type
      let newBalance = user.creditBalance;
      if (transaction.transactionType === 'purchase' || transaction.transactionType === 'bonus') {
        newBalance += transaction.amount;
      } else if (transaction.transactionType === 'refund') {
        newBalance += transaction.amount;
      } else if (transaction.transactionType === 'penalty') {
        newBalance = Math.max(0, newBalance - transaction.amount);
      }

      // Update user credit balance
      await this.userRepository.update(transaction.userId, {
        creditBalance: newBalance,
        lastCreditUpdate: new Date()
      });

      // Create credit history record
      await this.userCreditHistoryRepository.create({
        userId: transaction.userId,
        transactionType: transaction.transactionType === 'purchase' || transaction.transactionType === 'bonus' ? 'credit' : 'debit',
        amount: transaction.amount,
        description: transaction.description,
        balanceAfter: newBalance,
        processedBy,
        transactionId: transaction.referenceNumber
      });

      // Update transaction status
      return await this.creditTransactionRepository.update(id, {
        status: 'completed',
        processedAt: new Date(),
        processedBy
      });
    } catch (error) {
      throw new Error(`Failed to process credit transaction: ${error.message}`);
    }
  }

  /**
   * Cancel credit transaction
   * @param {string} id - Transaction ID
   * @param {string} reason - Cancellation reason
   * @param {string} cancelledBy - User ID who cancelled the transaction
   * @returns {Promise<Object|null>} Cancelled transaction
   */
  async cancelCreditTransaction(id, reason, cancelledBy) {
    try {
      const transaction = await this.creditTransactionRepository.findById(id);
      if (!transaction) {
        throw new Error('Credit transaction not found');
      }

      if (transaction.status !== 'pending') {
        throw new Error('Only pending transactions can be cancelled');
      }

      return await this.creditTransactionRepository.update(id, {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy,
        cancellationReason: reason
      });
    } catch (error) {
      throw new Error(`Failed to cancel credit transaction: ${error.message}`);
    }
  }

  /**
   * Get credit transaction statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getCreditTransactionStats(filters = {}, groupBy = 'day') {
    try {
      const pipeline = [
        { $match: filters },
        {
          $group: {
            _id: {
              status: '$status',
              transactionType: '$transactionType'
            },
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            avgAmount: { $avg: '$amount' }
          }
        }
      ];

      const stats = await this.creditTransactionRepository.aggregate(pipeline);

      // Get time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timeStatsPipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            pendingCount: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.creditTransactionRepository.aggregate(timeStatsPipeline);

      return {
        summary: stats,
        timeStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get credit transaction statistics: ${error.message}`);
    }
  }

  /**
   * Get pending transactions
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Pending transactions
   */
  async getPendingTransactions(options = {}) {
    try {
      return await this.creditTransactionRepository.paginate(
        { status: 'pending' },
        {
          ...options,
          populate: [{ path: 'userId', select: 'firstName lastName email' }]
        }
      );
    } catch (error) {
      throw new Error(`Failed to get pending transactions: ${error.message}`);
    }
  }

  /**
   * Refund credit transaction
   * @param {string} id - Transaction ID
   * @param {number} amount - Refund amount
   * @param {string} reason - Refund reason
   * @param {string} refundedBy - User ID who processed the refund
   * @returns {Promise<Object>} Refund transaction
   */
  async refundCreditTransaction(id, amount, reason, refundedBy) {
    try {
      const originalTransaction = await this.creditTransactionRepository.findById(id);
      if (!originalTransaction) {
        throw new Error('Original transaction not found');
      }

      if (originalTransaction.status !== 'completed') {
        throw new Error('Can only refund completed transactions');
      }

      if (amount > originalTransaction.amount) {
        throw new Error('Refund amount cannot exceed original transaction amount');
      }

      // Create refund transaction
      const refundTransaction = await this.createCreditTransaction({
        userId: originalTransaction.userId,
        transactionType: 'refund',
        amount,
        currency: originalTransaction.currency,
        description: `Refund for transaction ${originalTransaction.referenceNumber}: ${reason}`,
        referenceNumber: this.generateReferenceNumber(),
        originalTransactionId: originalTransaction._id,
        createdBy: refundedBy
      });

      // Process the refund immediately
      await this.processCreditTransaction(refundTransaction._id, refundedBy);

      return refundTransaction;
    } catch (error) {
      throw new Error(`Failed to refund credit transaction: ${error.message}`);
    }
  }

  /**
   * Generate reference number
   * @returns {string} Reference number
   */
  generateReferenceNumber() {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `CT${timestamp}${random}`;
  }

  /**
   * Get time grouping for aggregation
   * @param {string} groupBy - Group by period
   * @returns {Object} MongoDB grouping expression
   */
  getTimeGrouping(groupBy) {
    switch (groupBy) {
      case 'hour':
        return {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          day: { $dayOfMonth: '$transactionDate' },
          hour: { $hour: '$transactionDate' }
        };
      case 'day':
        return {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          day: { $dayOfMonth: '$transactionDate' }
        };
      case 'week':
        return {
          year: { $year: '$transactionDate' },
          week: { $week: '$transactionDate' }
        };
      case 'month':
        return {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' }
        };
      case 'year':
        return {
          year: { $year: '$transactionDate' }
        };
      default:
        return {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          day: { $dayOfMonth: '$transactionDate' }
        };
    }
  }
}

module.exports = CreditTransactionService;