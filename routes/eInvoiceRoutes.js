const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createEInvoice,
  getEInvoices,
  getEInvoice,
  updateEInvoice,
  deleteEInvoice,
  getEInvoicesByCompany,
  getEInvoicesByStatus,
  submitEInvoice,
  cancelEInvoice,
  validateEInvoice,
  getEInvoiceStatistics
} = require('../controllers/eInvoiceController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/e-invoices:
 *   get:
 *     summary: Get all e-invoice records
 *     tags: [E-Invoices]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page
 *       - in: query
 *         name: companyId
 *         schema:
 *           type: string
 *         description: Filter by company ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by invoice status
 *       - in: query
 *         name: invoiceType
 *         schema:
 *           type: string
 *         description: Filter by invoice type
 *     responses:
 *       200:
 *         description: E-invoice records retrieved successfully
 *   post:
 *     summary: Create a new e-invoice record
 *     tags: [E-Invoices]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: E-invoice record created successfully
 */
router.route('/')
  .get(getEInvoices)
  .post(authorize('admin', 'tax_preparer'), createEInvoice);

// Statistics route
router.get('/statistics', getEInvoiceStatistics);

// Get e-invoices by company
router.get('/company/:companyId', getEInvoicesByCompany);

// Get e-invoices by status
router.get('/status/:status', getEInvoicesByStatus);

// Validate e-invoice
router.post('/validate', authorize('admin', 'tax_preparer'), validateEInvoice);

/**
 * @swagger
 * /api/e-invoices/{id}:
 *   get:
 *     summary: Get an e-invoice record by ID
 *     tags: [E-Invoices]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: E-invoice ID
 *     responses:
 *       200:
 *         description: E-invoice record retrieved successfully
 */
router.route('/:id')
  .get(getEInvoice)
  .put(authorize('admin', 'tax_preparer'), updateEInvoice)
  .delete(authorize('admin'), deleteEInvoice);

// E-invoice actions
router.post('/:id/submit', authorize('admin', 'tax_preparer'), submitEInvoice);
router.post('/:id/cancel', authorize('admin', 'tax_preparer'), cancelEInvoice);

module.exports = router;