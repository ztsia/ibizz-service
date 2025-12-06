const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createUserCreditHistory,
  getUserCreditHistories,
  getUserCreditHistory,
  updateUserCreditHistory,
  deleteUserCreditHistory,
  getUserCreditHistoryByUser,
  getUserCreditHistoryByType,
  calculateUserCreditBalance,
  exportUserCreditHistory,
  getUserCreditHistoryStatistics
} = require('../controllers/userCreditHistoryController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/user-credit-histories:
 *   get:
 *     summary: Get all user credit history records
 *     tags: [User Credit History]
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
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter by start date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter by end date
 *     responses:
 *       200:
 *         description: User credit history records retrieved successfully
 *   post:
 *     summary: Create a new user credit history record
 *     tags: [User Credit History]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: User credit history record created successfully
 */
router.route('/')
  .get(authorize('admin'), getUserCreditHistories)
  .post(createUserCreditHistory);

// Statistics route
router.get('/statistics', authorize('admin'), getUserCreditHistoryStatistics);

// Get user credit history by user
router.get('/user/:userId', getUserCreditHistoryByUser);

// Get user credit history by type
router.get('/type/:transactionType', authorize('admin'), getUserCreditHistoryByType);

// Calculate user credit balance
router.get('/balance/:userId', calculateUserCreditBalance);

// Export user credit history
router.post('/export', authorize('admin'), exportUserCreditHistory);

/**
 * @swagger
 * /api/user-credit-histories/{id}:
 *   get:
 *     summary: Get a user credit history record by ID
 *     tags: [User Credit History]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User credit history ID
 *     responses:
 *       200:
 *         description: User credit history record retrieved successfully
 */
router.route('/:id')
  .get(getUserCreditHistory)
  .put(authorize('admin'), updateUserCreditHistory)
  .delete(authorize('admin'), deleteUserCreditHistory);

module.exports = router;