const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createAiInteractionLog,
  getAiInteractionLogs,
  getAiInteractionLog,
  updateAiInteractionLog,
  deleteAiInteractionLog,
  getAiInteractionLogsByUser,
  getAiInteractionLogsByType,
  getAiInteractionLogStatistics
} = require('../controllers/aiInteractionLogController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/ai-interaction-logs:
 *   get:
 *     summary: Get all AI interaction logs
 *     tags: [AI Interaction Logs]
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
 *         name: interactionType
 *         schema:
 *           type: string
 *         description: Filter by interaction type
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *     responses:
 *       200:
 *         description: AI interaction logs retrieved successfully
 *   post:
 *     summary: Create a new AI interaction log
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: AI interaction log created successfully
 */
router.route('/')
  .get(authorize('admin'), getAiInteractionLogs)
  .post(createAiInteractionLog);

// Statistics route
router.get('/statistics', authorize('admin'), getAiInteractionLogStatistics);

// Get logs by user
router.get('/user/:userId', authorize('admin'), getAiInteractionLogsByUser);

// Get logs by type
router.get('/type/:interactionType', authorize('admin'), getAiInteractionLogsByType);

/**
 * @swagger
 * /api/ai-interaction-logs/{id}:
 *   get:
 *     summary: Get an AI interaction log by ID
 *     tags: [AI Interaction Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI interaction log ID
 *     responses:
 *       200:
 *         description: AI interaction log retrieved successfully
 */
router.route('/:id')
  .get(authorize('admin'), getAiInteractionLog)
  .put(authorize('admin'), updateAiInteractionLog)
  .delete(authorize('admin'), deleteAiInteractionLog);

module.exports = router;