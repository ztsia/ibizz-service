const { body, param, query, validationResult } = require('express-validator');
const EInvoiceService = require('../services/eInvoiceService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * E-Invoice Controller
 * Handles all electronic invoice related operations
 */
class EInvoiceController {
  /**
   * Get all e-invoices with pagination and filtering
   * @route GET /api/e-invoices
   * @access Private
   */
  static async getAllEInvoices(req, res) {
    try {
      const { page = 1, limit = 10, userId, status, startDate, endDate, overdue } = req.query;
      
      const filters = {};
      if (userId) filters.userId = userId;
      if (status) filters.status = status;
      if (startDate && endDate) {
        filters.invoiceDate = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      if (overdue === 'true') {
        filters.dueDate = { $lt: new Date() };
        filters.status = { $nin: ['paid', 'cancelled'] };
      }
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { invoiceDate: -1 }
      };
      
      const result = await EInvoiceService.getAllEInvoices(filters, options);
      
      return apiResponse.success(res, result, 'E-invoices retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get e-invoice by ID
   * @route GET /api/e-invoices/:id
   * @access Private
   */
  static async getEInvoiceById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const invoice = await EInvoiceService.getEInvoiceById(req.params.id);
      
      if (!invoice) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      return apiResponse.success(res, invoice, 'E-invoice retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Create new e-invoice
   * @route POST /api/e-invoices
   * @access Private
   */
  static async createEInvoice(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const invoiceData = {
        ...req.body,
        createdBy: req.user.id
      };
      
      const invoice = await EInvoiceService.createEInvoice(invoiceData);
      
      return apiResponse.created(res, invoice, 'E-invoice created successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Update e-invoice
   * @route PUT /api/e-invoices/:id
   * @access Private
   */
  static async updateEInvoice(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };
      
      const invoice = await EInvoiceService.updateEInvoice(req.params.id, updateData);
      
      if (!invoice) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      return apiResponse.success(res, invoice, 'E-invoice updated successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Delete e-invoice
   * @route DELETE /api/e-invoices/:id
   * @access Private
   */
  static async deleteEInvoice(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const result = await EInvoiceService.deleteEInvoice(req.params.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      return apiResponse.success(res, null, 'E-invoice deleted successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get e-invoices by user
   * @route GET /api/e-invoices/user/:userId
   * @access Private
   */
  static async getEInvoicesByUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { page = 1, limit = 10, status } = req.query;
      const filters = {};
      if (status) filters.status = status;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { invoiceDate: -1 }
      };
      
      const result = await EInvoiceService.getEInvoicesByUser(req.params.userId, filters, options);
      
      return apiResponse.success(res, result, 'User e-invoices retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Send e-invoice
   * @route POST /api/e-invoices/:id/send
   * @access Private
   */
  static async sendEInvoice(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { email, message } = req.body;
      const result = await EInvoiceService.sendEInvoice(req.params.id, email, message, req.user.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      return apiResponse.success(res, result, 'E-invoice sent successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Mark e-invoice as paid
   * @route POST /api/e-invoices/:id/pay
   * @access Private
   */
  static async markEInvoiceAsPaid(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { paymentMethod, paymentReference, paidAmount } = req.body;
      const result = await EInvoiceService.markEInvoiceAsPaid(
        req.params.id,
        paymentMethod,
        paymentReference,
        paidAmount,
        req.user.id
      );
      
      if (!result) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      return apiResponse.success(res, result, 'E-invoice marked as paid successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Cancel e-invoice
   * @route POST /api/e-invoices/:id/cancel
   * @access Private
   */
  static async cancelEInvoice(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { reason } = req.body;
      const result = await EInvoiceService.cancelEInvoice(req.params.id, reason, req.user.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      return apiResponse.success(res, result, 'E-invoice cancelled successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get overdue e-invoices
   * @route GET /api/e-invoices/overdue
   * @access Private
   */
  static async getOverdueEInvoices(req, res) {
    try {
      const { page = 1, limit = 10, days } = req.query;
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { dueDate: 1 }
      };
      
      const result = await EInvoiceService.getOverdueEInvoices(parseInt(days) || 0, options);
      
      return apiResponse.success(res, result, 'Overdue e-invoices retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get e-invoice statistics
   * @route GET /api/e-invoices/stats
   * @access Private
   */
  static async getEInvoiceStats(req, res) {
    try {
      const { userId, startDate, endDate, groupBy } = req.query;
      
      const filters = {};
      if (userId) filters.userId = userId;
      if (startDate && endDate) {
        filters.invoiceDate = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      
      const stats = await EInvoiceService.getEInvoiceStats(filters, groupBy);
      
      return apiResponse.success(res, stats, 'E-invoice statistics retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Generate e-invoice PDF
   * @route GET /api/e-invoices/:id/pdf
   * @access Private
   */
  static async generateEInvoicePDF(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const pdfBuffer = await EInvoiceService.generateEInvoicePDF(req.params.id);
      
      if (!pdfBuffer) {
        return apiResponse.notFound(res, 'E-invoice not found');
      }
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=invoice-${req.params.id}.pdf`);
      res.send(pdfBuffer);
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get aging report
   * @route GET /api/e-invoices/aging-report
   * @access Private
   */
  static async getAgingReport(req, res) {
    try {
      const { userId, asOfDate } = req.query;
      
      const filters = {};
      if (userId) filters.userId = userId;
      
      const report = await EInvoiceService.getAgingReport(filters, asOfDate ? new Date(asOfDate) : new Date());
      
      return apiResponse.success(res, report, 'Aging report retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }
}

// Validation middleware
EInvoiceController.validateCreate = [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('creditTransactionId').optional().isMongoId().withMessage('Valid credit transaction ID is required'),
  body('invoiceNumber').notEmpty().withMessage('Invoice number is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('currency').notEmpty().withMessage('Currency is required'),
  body('invoiceDate').isISO8601().withMessage('Valid invoice date is required'),
  body('dueDate').isISO8601().withMessage('Valid due date is required'),
  body('invoiceData').isObject().withMessage('Invoice data must be an object')
];

EInvoiceController.validateUpdate = [
  param('id').isMongoId().withMessage('Valid invoice ID is required'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('currency').optional().notEmpty().withMessage('Currency cannot be empty'),
  body('invoiceDate').optional().isISO8601().withMessage('Valid invoice date is required'),
  body('dueDate').optional().isISO8601().withMessage('Valid due date is required')
];

EInvoiceController.validateId = [
  param('id').isMongoId().withMessage('Valid invoice ID is required')
];

EInvoiceController.validateUserId = [
  param('userId').isMongoId().withMessage('Valid user ID is required')
];

EInvoiceController.validateSend = [
  param('id').isMongoId().withMessage('Valid invoice ID is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('message').optional().notEmpty().withMessage('Message cannot be empty')
];

EInvoiceController.validatePay = [
  param('id').isMongoId().withMessage('Valid invoice ID is required'),
  body('paymentMethod').notEmpty().withMessage('Payment method is required'),
  body('paymentReference').optional().notEmpty().withMessage('Payment reference cannot be empty'),
  body('paidAmount').optional().isFloat({ min: 0 }).withMessage('Paid amount must be a positive number')
];

EInvoiceController.validateCancel = [
  param('id').isMongoId().withMessage('Valid invoice ID is required'),
  body('reason').optional().notEmpty().withMessage('Cancellation reason cannot be empty')
];

module.exports = EInvoiceController;