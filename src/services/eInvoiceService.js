const EInvoiceRepository = require('../repositories/EInvoiceRepository');
const UserRepository = require('../repositories/UserRepository');
const CreditTransactionRepository = require('../repositories/CreditTransactionRepository');

/**
 * E-Invoice Service
 * Business logic for electronic invoice operations
 */
class EInvoiceService {
  constructor() {
    this.eInvoiceRepository = new EInvoiceRepository();
    this.userRepository = new UserRepository();
    this.creditTransactionRepository = new CreditTransactionRepository();
  }

  /**
   * Get all e-invoices with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated e-invoices
   */
  async getAllEInvoices(filters = {}, options = {}) {
    try {
      return await this.eInvoiceRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'creditTransactionId', select: 'referenceNumber amount transactionType' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get e-invoices: ${error.message}`);
    }
  }

  /**
   * Get e-invoice by ID
   * @param {string} id - Invoice ID
   * @returns {Promise<Object|null>} E-invoice or null
   */
  async getEInvoiceById(id) {
    try {
      return await this.eInvoiceRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'creditTransactionId', select: 'referenceNumber amount transactionType description' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get e-invoice: ${error.message}`);
    }
  }

  /**
   * Create new e-invoice
   * @param {Object} invoiceData - Invoice data
   * @returns {Promise<Object>} Created e-invoice
   */
  async createEInvoice(invoiceData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(invoiceData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate credit transaction exists if provided
      if (invoiceData.creditTransactionId) {
        const transaction = await this.creditTransactionRepository.findById(invoiceData.creditTransactionId);
        if (!transaction) {
          throw new Error('Credit transaction not found');
        }
      }

      // Check for duplicate invoice number
      const existingInvoice = await this.eInvoiceRepository.findOne({
        invoiceNumber: invoiceData.invoiceNumber
      });
      
      if (existingInvoice) {
        throw new Error('Invoice number already exists');
      }

      // Set default values
      const invoiceDefaults = {
        status: 'draft',
        currency: invoiceData.currency || 'MYR',
        filePath: null
      };

      // Validate due date is after invoice date
      if (new Date(invoiceData.dueDate) <= new Date(invoiceData.invoiceDate)) {
        throw new Error('Due date must be after invoice date');
      }

      return await this.eInvoiceRepository.create({
        ...invoiceDefaults,
        ...invoiceData
      });
    } catch (error) {
      throw new Error(`Failed to create e-invoice: ${error.message}`);
    }
  }

  /**
   * Update e-invoice
   * @param {string} id - Invoice ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated e-invoice
   */
  async updateEInvoice(id, updateData) {
    try {
      // Check if invoice exists and is not paid
      const existingInvoice = await this.eInvoiceRepository.findById(id);
      if (!existingInvoice) {
        throw new Error('E-invoice not found');
      }

      if (existingInvoice.status === 'paid') {
        throw new Error('Cannot update paid invoice');
      }

      // Validate user exists if being updated
      if (updateData.userId) {
        const user = await this.userRepository.findById(updateData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      // Check for duplicate invoice number if being updated
      if (updateData.invoiceNumber) {
        const existingInvoiceNumber = await this.eInvoiceRepository.findOne({
          invoiceNumber: updateData.invoiceNumber,
          _id: { $ne: id }
        });
        
        if (existingInvoiceNumber) {
          throw new Error('Invoice number already exists');
        }
      }

      // Validate due date is after invoice date
      const invoiceDate = updateData.invoiceDate || existingInvoice.invoiceDate;
      const dueDate = updateData.dueDate || existingInvoice.dueDate;
      if (new Date(dueDate) <= new Date(invoiceDate)) {
        throw new Error('Due date must be after invoice date');
      }

      return await this.eInvoiceRepository.update(id, updateData);
    } catch (error) {
      throw new Error(`Failed to update e-invoice: ${error.message}`);
    }
  }

  /**
   * Delete e-invoice
   * @param {string} id - Invoice ID
   * @returns {Promise<Object|null>} Deleted e-invoice
   */
  async deleteEInvoice(id) {
    try {
      // Check if invoice can be deleted
      const invoice = await this.eInvoiceRepository.findById(id);
      if (!invoice) {
        throw new Error('E-invoice not found');
      }

      if (invoice.status === 'paid') {
        throw new Error('Cannot delete paid invoice');
      }

      return await this.eInvoiceRepository.delete(id);
    } catch (error) {
      throw new Error(`Failed to delete e-invoice: ${error.message}`);
    }
  }

  /**
   * Get e-invoices by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated e-invoices
   */
  async getEInvoicesByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.eInvoiceRepository.paginate(combinedFilters, {
        ...options,
        populate: [{ path: 'creditTransactionId', select: 'referenceNumber amount' }]
      });
    } catch (error) {
      throw new Error(`Failed to get user e-invoices: ${error.message}`);
    }
  }

  /**
   * Send e-invoice
   * @param {string} id - Invoice ID
   * @param {string} email - Recipient email
   * @param {string} message - Optional message
   * @param {string} sentBy - User ID who sent the invoice
   * @returns {Promise<Object|null>} Updated invoice
   */
  async sendEInvoice(id, email, message, sentBy) {
    try {
      const invoice = await this.eInvoiceRepository.findById(id);
      if (!invoice) {
        throw new Error('E-invoice not found');
      }

      if (invoice.status === 'cancelled') {
        throw new Error('Cannot send cancelled invoice');
      }

      // Here you would integrate with email service
      // For now, we'll just update the status
      
      return await this.eInvoiceRepository.update(id, {
        status: 'sent',
        sentAt: new Date(),
        sentBy,
        sentTo: email,
        sentMessage: message
      });
    } catch (error) {
      throw new Error(`Failed to send e-invoice: ${error.message}`);
    }
  }

  /**
   * Mark e-invoice as paid
   * @param {string} id - Invoice ID
   * @param {string} paymentMethod - Payment method
   * @param {string} paymentReference - Payment reference
   * @param {number} paidAmount - Amount paid (optional, defaults to invoice amount)
   * @param {string} paidBy - User ID who marked as paid
   * @returns {Promise<Object|null>} Updated invoice
   */
  async markEInvoiceAsPaid(id, paymentMethod, paymentReference, paidAmount, paidBy) {
    try {
      const invoice = await this.eInvoiceRepository.findById(id);
      if (!invoice) {
        throw new Error('E-invoice not found');
      }

      if (invoice.status === 'paid') {
        throw new Error('Invoice is already paid');
      }

      if (invoice.status === 'cancelled') {
        throw new Error('Cannot mark cancelled invoice as paid');
      }

      const actualPaidAmount = paidAmount || invoice.amount;
      
      return await this.eInvoiceRepository.update(id, {
        status: 'paid',
        paidDate: new Date(),
        paidBy,
        paymentMethod,
        paymentReference,
        paidAmount: actualPaidAmount
      });
    } catch (error) {
      throw new Error(`Failed to mark e-invoice as paid: ${error.message}`);
    }
  }

  /**
   * Cancel e-invoice
   * @param {string} id - Invoice ID
   * @param {string} reason - Cancellation reason
   * @param {string} cancelledBy - User ID who cancelled the invoice
   * @returns {Promise<Object|null>} Cancelled invoice
   */
  async cancelEInvoice(id, reason, cancelledBy) {
    try {
      const invoice = await this.eInvoiceRepository.findById(id);
      if (!invoice) {
        throw new Error('E-invoice not found');
      }

      if (invoice.status === 'paid') {
        throw new Error('Cannot cancel paid invoice');
      }

      return await this.eInvoiceRepository.update(id, {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy,
        cancellationReason: reason
      });
    } catch (error) {
      throw new Error(`Failed to cancel e-invoice: ${error.message}`);
    }
  }

  /**
   * Get overdue e-invoices
   * @param {number} days - Days overdue (0 for all overdue)
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Overdue invoices
   */
  async getOverdueEInvoices(days = 0, options = {}) {
    try {
      const cutoffDate = new Date();
      if (days > 0) {
        cutoffDate.setDate(cutoffDate.getDate() - days);
      }

      const filters = {
        dueDate: { $lt: cutoffDate },
        status: { $nin: ['paid', 'cancelled'] }
      };

      return await this.eInvoiceRepository.paginate(filters, {
        ...options,
        populate: [{ path: 'userId', select: 'firstName lastName email' }]
      });
    } catch (error) {
      throw new Error(`Failed to get overdue e-invoices: ${error.message}`);
    }
  }

  /**
   * Get e-invoice statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getEInvoiceStats(filters = {}, groupBy = 'month') {
    try {
      const pipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            avgAmount: { $avg: '$amount' }
          }
        }
      ];

      const statusStats = await this.eInvoiceRepository.aggregate(pipeline);

      // Get overdue statistics
      const overdueStats = await this.eInvoiceRepository.aggregate([
        {
          $match: {
            ...filters,
            dueDate: { $lt: new Date() },
            status: { $nin: ['paid', 'cancelled'] }
          }
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);

      // Get time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timeStatsPipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            paidCount: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] }
            },
            paidAmount: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] }
            }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.eInvoiceRepository.aggregate(timeStatsPipeline);

      return {
        statusStats,
        overdueStats: overdueStats[0] || { count: 0, totalAmount: 0 },
        timeStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get e-invoice statistics: ${error.message}`);
    }
  }

  /**
   * Generate e-invoice PDF
   * @param {string} id - Invoice ID
   * @returns {Promise<Buffer|null>} PDF buffer or null
   */
  async generateEInvoicePDF(id) {
    try {
      const invoice = await this.getEInvoiceById(id);
      if (!invoice) {
        return null;
      }

      // Here you would integrate with PDF generation library
      // For now, we'll return a placeholder
      const pdfContent = `Invoice: ${invoice.invoiceNumber}\nAmount: ${invoice.currency} ${invoice.amount}\nDue Date: ${invoice.dueDate}`;
      return Buffer.from(pdfContent, 'utf8');
    } catch (error) {
      throw new Error(`Failed to generate e-invoice PDF: ${error.message}`);
    }
  }

  /**
   * Get aging report
   * @param {Object} filters - Filter criteria
   * @param {Date} asOfDate - As of date for aging calculation
   * @returns {Promise<Object>} Aging report
   */
  async getAgingReport(filters = {}, asOfDate = new Date()) {
    try {
      const pipeline = [
        {
          $match: {
            ...filters,
            status: { $nin: ['paid', 'cancelled'] },
            dueDate: { $exists: true }
          }
        },
        {
          $addFields: {
            daysOverdue: {
              $divide: [
                { $subtract: [asOfDate, '$dueDate'] },
                1000 * 60 * 60 * 24
              ]
            }
          }
        },
        {
          $addFields: {
            agingBucket: {
              $switch: {
                branches: [
                  { case: { $lte: ['$daysOverdue', 0] }, then: 'Current' },
                  { case: { $lte: ['$daysOverdue', 30] }, then: '1-30 days' },
                  { case: { $lte: ['$daysOverdue', 60] }, then: '31-60 days' },
                  { case: { $lte: ['$daysOverdue', 90] }, then: '61-90 days' },
                  { case: { $gt: ['$daysOverdue', 90] }, then: '90+ days' }
                ],
                default: 'Current'
              }
            }
          }
        },
        {
          $group: {
            _id: '$agingBucket',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            invoices: {
              $push: {
                invoiceNumber: '$invoiceNumber',
                amount: '$amount',
                dueDate: '$dueDate',
                daysOverdue: '$daysOverdue',
                userId: '$userId'
              }
            }
          }
        },
        {
          $sort: {
            '_id': 1
          }
        }
      ];

      const agingData = await this.eInvoiceRepository.aggregate(pipeline);

      // Calculate totals
      const totals = agingData.reduce(
        (acc, bucket) => {
          acc.totalCount += bucket.count;
          acc.totalAmount += bucket.totalAmount;
          return acc;
        },
        { totalCount: 0, totalAmount: 0 }
      );

      return {
        asOfDate,
        agingBuckets: agingData,
        totals
      };
    } catch (error) {
      throw new Error(`Failed to get aging report: ${error.message}`);
    }
  }

  /**
   * Get time grouping for aggregation
   * @param {string} groupBy - Group by period
   * @returns {Object} MongoDB grouping expression
   */
  getTimeGrouping(groupBy) {
    switch (groupBy) {
      case 'day':
        return {
          year: { $year: '$invoiceDate' },
          month: { $month: '$invoiceDate' },
          day: { $dayOfMonth: '$invoiceDate' }
        };
      case 'week':
        return {
          year: { $year: '$invoiceDate' },
          week: { $week: '$invoiceDate' }
        };
      case 'month':
        return {
          year: { $year: '$invoiceDate' },
          month: { $month: '$invoiceDate' }
        };
      case 'year':
        return {
          year: { $year: '$invoiceDate' }
        };
      default:
        return {
          year: { $year: '$invoiceDate' },
          month: { $month: '$invoiceDate' }
        };
    }
  }
}

module.exports = EInvoiceService;