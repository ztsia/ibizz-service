const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createWorkflowNotification,
  getWorkflowNotifications,
  getWorkflowNotification,
  updateWorkflowNotification,
  deleteWorkflowNotification,
  markNotificationAsRead,
  markNotificationAsUnread,
  getUnreadNotifications,
  getNotificationsByUser,
  getWorkflowNotificationStatistics
} = require('../controllers/workflowNotificationController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/workflow-notifications:
 *   get:
 *     summary: Get all workflow notifications
 *     tags: [Workflow Notifications]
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
 *         name: isRead
 *         schema:
 *           type: boolean
 *         description: Filter by read status
 *       - in: query
 *         name: notificationType
 *         schema:
 *           type: string
 *         description: Filter by notification type
 *     responses:
 *       200:
 *         description: Workflow notifications retrieved successfully
 *   post:
 *     summary: Create a new workflow notification
 *     tags: [Workflow Notifications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Workflow notification created successfully
 */
router.route('/')
  .get(getWorkflowNotifications)
  .post(authorize('admin', 'tax_preparer'), createWorkflowNotification);

// Statistics route
router.get('/statistics', getWorkflowNotificationStatistics);

// Get unread notifications
router.get('/unread', getUnreadNotifications);

// Get notifications by user
router.get('/user/:userId', authorize('admin'), getNotificationsByUser);

/**
 * @swagger
 * /api/workflow-notifications/{id}:
 *   get:
 *     summary: Get a workflow notification by ID
 *     tags: [Workflow Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow notification ID
 *     responses:
 *       200:
 *         description: Workflow notification retrieved successfully
 */
router.route('/:id')
  .get(getWorkflowNotification)
  .put(authorize('admin', 'tax_preparer'), updateWorkflowNotification)
  .delete(authorize('admin'), deleteWorkflowNotification);

// Notification status routes
router.post('/:id/read', markNotificationAsRead);
router.post('/:id/unread', markNotificationAsUnread);

module.exports = router;