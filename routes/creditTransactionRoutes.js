const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createCreditTransaction,
  getCreditTransactions,
  getCreditTransaction,
  updateCreditTransaction,
  deleteCreditTransaction,
  getCreditTransactionsByUser,
  getCreditTransactionsByType,
  processCreditPurchase,
  refundCreditTransaction,
  getCreditTransactionStatistics
} = require('../controllers/creditTransactionController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/credit-transactions:
 *   get:
 *     summary: Get all credit transaction records
 *     tags: [Credit Transactions]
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
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: transactionType
 *         schema:
 *           type: string
 *         description: Filter by transaction type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by transaction status
 *     responses:
 *       200:
 *         description: Credit transaction records retrieved successfully
 *   post:
 *     summary: Create a new credit transaction record
 *     tags: [Credit Transactions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Credit transaction record created successfully
 */
router.route('/')
  .get(authorize('admin'), getCreditTransactions)
  .post(createCreditTransaction);

// Statistics route
router.get('/statistics', authorize('admin'), getCreditTransactionStatistics);

// Get credit transactions by user
router.get('/user/:userId', getCreditTransactionsByUser);

// Get credit transactions by type
router.get('/type/:transactionType', authorize('admin'), getCreditTransactionsByType);

// Process credit purchase
router.post('/purchase', processCreditPurchase);

/**
 * @swagger
 * /api/credit-transactions/{id}:
 *   get:
 *     summary: Get a credit transaction record by ID
 *     tags: [Credit Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Credit transaction ID
 *     responses:
 *       200:
 *         description: Credit transaction record retrieved successfully
 */
router.route('/:id')
  .get(getCreditTransaction)
  .put(authorize('admin'), updateCreditTransaction)
  .delete(authorize('admin'), deleteCreditTransaction);

// Refund credit transaction
router.post('/:id/refund', authorize('admin'), refundCreditTransaction);

module.exports = router;