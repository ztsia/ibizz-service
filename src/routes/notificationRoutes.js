const express = require('express');
const { body } = require('express-validator');
const NotificationController = require('../controllers/notificationController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Simple validation
const notificationValidation = {
  create: [
    body('userId').isMongoId().withMessage('Valid user ID is required'),
    body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1 and 100 characters'),
    body('message').trim().isLength({ min: 1, max: 500 }).withMessage('Message must be between 1 and 500 characters'),
    body('type').optional().isIn(['info', 'warning', 'error', 'success']).withMessage('Invalid type')
  ],
  
  bulk: [
    body('userIds').isArray({ min: 1 }).withMessage('User IDs array is required'),
    body('userIds.*').isMongoId().withMessage('Each user ID must be valid'),
    body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1 and 100 characters'),
    body('message').trim().isLength({ min: 1, max: 500 }).withMessage('Message must be between 1 and 500 characters')
  ]
};

// User routes
router.get('/', authenticate, NotificationController.getNotifications);
router.get('/unread-count', authenticate, NotificationController.getUnreadCount);
router.get('/:id', authenticate, NotificationController.getNotificationById);
router.patch('/:id/read', authenticate, NotificationController.markAsRead);
router.patch('/read-all', authenticate, NotificationController.markAllAsRead);
router.delete('/:id', authenticate, NotificationController.deleteNotification);
router.delete('/', authenticate, NotificationController.deleteAllNotifications);

// Admin routes
router.post('/', authenticate, authorize(['admin']), notificationValidation.create, NotificationController.createNotification);
router.post('/bulk', authenticate, authorize(['admin']), notificationValidation.bulk, NotificationController.createBulkNotifications);

module.exports = router;