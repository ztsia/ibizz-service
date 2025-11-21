const BaseRepository = require('./BaseRepository');
const EInvoice = require('../models/EInvoice');

/**
 * Repository for EInvoice model
 * Handles CRUD operations and business logic for electronic invoices
 */
class EInvoiceRepository extends BaseRepository {
  constructor() {
    super(EInvoice);
  }

  /**
   * Find e-invoices by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of e-invoices
   */
  async findByUser(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Error finding e-invoices by user: ${error.message}`);
    }
  }

  /**
   * Find e-invoices by credit transaction ID
   * @param {string} creditTransactionId - Credit transaction ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of e-invoices
   */
  async findByCreditTransaction(creditTransactionId, options = {}) {
    try {
      return await this.find({ creditTransactionId }, options);
    } catch (error) {
      throw new Error(`Error finding e-invoices by credit transaction: ${error.message}`);
    }
  }

  /**
   * Find e-invoice by invoice number
   * @param {string} invoiceNumber - Invoice number
   * @returns {Promise<Object|null>} E-invoice or null
   */
  async findByInvoiceNumber(invoiceNumber) {
    try {
      return await this.findOne({ invoiceNumber });
    } catch (error) {
      throw new Error(`Error finding e-invoice by invoice number: ${error.message}`);
    }
  }

  /**
   * Find e-invoices by status
   * @param {string} status - Invoice status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of e-invoices
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Error finding e-invoices by status: ${error.message}`);
    }
  }

  /**
   * Find e-invoices by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} dateField - Date field to filter by ('invoiceDate', 'dueDate', 'paidDate')
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of e-invoices
   */
  async findByDateRange(startDate, endDate, dateField = 'invoiceDate', options = {}) {
    try {
      return await this.find({
        [dateField]: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding e-invoices by date range: ${error.message}`);
    }
  }

  /**
   * Find overdue e-invoices
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of overdue e-invoices
   */
  async findOverdue(options = {}) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      return await this.find({
        status: { $in: ['sent', 'draft'] },
        dueDate: { $lt: today }
      }, options);
    } catch (error) {
      throw new Error(`Error finding overdue e-invoices: ${error.message}`);
    }
  }

  /**
   * Find paid e-invoices
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of paid e-invoices
   */
  async findPaid(options = {}) {
    try {
      return await this.find({ status: 'paid' }, options);
    } catch (error) {
      throw new Error(`Error finding paid e-invoices: ${error.message}`);
    }
  }

  /**
   * Find pending e-invoices
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending e-invoices
   */
  async findPending(options = {}) {
    try {
      return await this.find({ status: { $in: ['draft', 'sent'] } }, options);
    } catch (error) {
      throw new Error(`Error finding pending e-invoices: ${error.message}`);
    }
  }

  /**
   * Calculate total invoice amount for a user
   * @param {string} userId - User ID
   * @param {string} status - Invoice status (optional)
   * @returns {Promise<number>} Total invoice amount
   */
  async calculateTotalAmount(userId, status = null) {
    try {
      const matchStage = { userId: this.toObjectId(userId) };
      if (status) matchStage.status = status;
      
      const result = await this.model.aggregate([
        { $match: matchStage },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      throw new Error(`Error calculating total invoice amount: ${error.message}`);
    }
  }

  /**
   * Get invoice statistics by status
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array>} Invoice statistics
   */
  async getInvoiceStatsByStatus(userId = null) {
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
      throw new Error(`Error getting invoice statistics: ${error.message}`);
    }
  }

  /**
   * Update invoice status
   * @param {string} id - Invoice ID
   * @param {string} status - New status
   * @param {Date} statusDate - Status change date (optional)
   * @returns {Promise<Object>} Updated invoice
   */
  async updateStatus(id, status, statusDate = null) {
    try {
      const updateData = { status };
      
      if (status === 'paid' && statusDate) {
        updateData.paidDate = statusDate;
      }
      
      return await this.update(id, updateData);
    } catch (error) {
      throw new Error(`Error updating invoice status: ${error.message}`);
    }
  }

  /**
   * Mark invoice as paid
   * @param {string} id - Invoice ID
   * @param {Date} paidDate - Payment date
   * @returns {Promise<Object>} Updated invoice
   */
  async markAsPaid(id, paidDate = new Date()) {
    try {
      return await this.update(id, {
        status: 'paid',
        paidDate
      });
    } catch (error) {
      throw new Error(`Error marking invoice as paid: ${error.message}`);
    }
  }

  /**
   * Update invoice data
   * @param {string} id - Invoice ID
   * @param {Object} invoiceData - Invoice data
   * @returns {Promise<Object>} Updated invoice
   */
  async updateInvoiceData(id, invoiceData) {
    try {
      return await this.update(id, { invoiceData });
    } catch (error) {
      throw new Error(`Error updating invoice data: ${error.message}`);
    }
  }

  /**
   * Get recent invoices for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of invoices to return
   * @returns {Promise<Array>} Array of recent invoices
   */
  async findRecentByUser(userId, limit = 10) {
    try {
      return await this.find(
        { userId: this.toObjectId(userId) },
        {
          limit,
          sort: { invoiceDate: -1, createdAt: -1 }
        }
      );
    } catch (error) {
      throw new Error(`Error finding recent invoices: ${error.message}`);
    }
  }

  /**
   * Get invoice aging report
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Object>} Invoice aging data
   */
  async getInvoiceAging(userId = null) {
    try {
      const matchStage = {
        status: { $in: ['sent', 'draft'] }
      };
      if (userId) matchStage.userId = this.toObjectId(userId);
      
      const today = new Date();
      
      const result = await this.model.aggregate([
        { $match: matchStage },
        {
          $addFields: {
            daysOverdue: {
              $cond: [
                { $lt: ['$dueDate', today] },
                { $divide: [{ $subtract: [today, '$dueDate'] }, 86400000] },
                0
              ]
            }
          }
        },
        {
          $group: {
            _id: {
              $switch: {
                branches: [
                  { case: { $lte: ['$daysOverdue', 0] }, then: 'current' },
                  { case: { $lte: ['$daysOverdue', 30] }, then: '1-30 days' },
                  { case: { $lte: ['$daysOverdue', 60] }, then: '31-60 days' },
                  { case: { $lte: ['$daysOverdue', 90] }, then: '61-90 days' }
                ],
                default: '90+ days'
              }
            },
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      
      return result;
    } catch (error) {
      throw new Error(`Error getting invoice aging: ${error.message}`);
    }
  }

  /**
   * Generate unique invoice number
   * @param {string} prefix - Invoice number prefix
   * @returns {Promise<string>} Unique invoice number
   */
  async generateInvoiceNumber(prefix = 'INV') {
    try {
      let invoiceNumber;
      let isUnique = false;
      let attempts = 0;
      const maxAttempts = 10;
      
      while (!isUnique && attempts < maxAttempts) {
        const year = new Date().getFullYear();
        const month = String(new Date().getMonth() + 1).padStart(2, '0');
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        invoiceNumber = `${prefix}-${year}${month}-${random}`;
        
        const existing = await this.findByInvoiceNumber(invoiceNumber);
        isUnique = !existing;
        attempts++;
      }
      
      if (!isUnique) {
        throw new Error('Unable to generate unique invoice number');
      }
      
      return invoiceNumber;
    } catch (error) {
      throw new Error(`Error generating invoice number: ${error.message}`);
    }
  }

  /**
   * Get monthly invoice summary
   * @param {string} userId - User ID
   * @param {number} year - Year
   * @param {number} month - Month (1-12)
   * @returns {Promise<Object>} Monthly summary
   */
  async getMonthlyInvoiceSummary(userId, year, month) {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);
      
      const result = await this.model.aggregate([
        {
          $match: {
            userId: this.toObjectId(userId),
            invoiceDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalInvoices: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            paidInvoices: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] }
            },
            paidAmount: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] }
            },
            pendingInvoices: {
              $sum: { $cond: [{ $in: ['$status', ['draft', 'sent']] }, 1, 0] }
            },
            overdueInvoices: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['draft', 'sent']] },
                      { $lt: ['$dueDate', new Date()] }
                    ]
                  },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalInvoices: 0,
        totalAmount: 0,
        paidInvoices: 0,
        paidAmount: 0,
        pendingInvoices: 0,
        overdueInvoices: 0
      };
    } catch (error) {
      throw new Error(`Error getting monthly invoice summary: ${error.message}`);
    }
  }

  /**
   * Find invoices due soon
   * @param {number} days - Number of days ahead to look
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of invoices due soon
   */
  async findDueSoon(days = 7, options = {}) {
    try {
      const today = new Date();
      const futureDate = new Date(today.getTime() + (days * 24 * 60 * 60 * 1000));
      
      return await this.find({
        status: { $in: ['sent', 'draft'] },
        dueDate: {
          $gte: today,
          $lte: futureDate
        }
      }, {
        ...options,
        sort: { dueDate: 1 }
      });
    } catch (error) {
      throw new Error(`Error finding invoices due soon: ${error.message}`);
    }
  }
}

module.exports = EInvoiceRepository;