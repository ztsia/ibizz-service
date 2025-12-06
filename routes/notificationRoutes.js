const express = require('express');
const { body } = require('express-validator');
const NotificationController = require('../controllers/notificationController');
const { auth: authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Enhanced validation for new notification schema
const notificationValidation = {
  create: [
    body('userId').isMongoId().withMessage('Valid user ID is required'),
    body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1 and 100 characters'),
    body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be between 1 and 1000 characters'),
    body('notificationType').optional().isIn(['info', 'warning', 'error', 'success', 'reminder', 'system', 'workflow', 'deadline', 'approval']).withMessage('Invalid notification type'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
    body('category').optional().isIn(['general', 'system', 'workflow', 'tax_filing', 'document', 'deadline', 'approval', 'payment', 'security']).withMessage('Invalid category'),
    body('sendEmail').optional().isBoolean().withMessage('sendEmail must be boolean'),
    body('sendSms').optional().isBoolean().withMessage('sendSms must be boolean'),
    body('sendPush').optional().isBoolean().withMessage('sendPush must be boolean')
  ],
  
  createSelf: [
    body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1 and 100 characters'),
    body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be between 1 and 1000 characters'),
    body('notificationType').optional().isIn(['info', 'warning', 'error', 'success', 'reminder', 'system', 'workflow', 'deadline', 'approval']).withMessage('Invalid notification type'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
    body('category').optional().isIn(['general', 'system', 'workflow', 'tax_filing', 'document', 'deadline', 'approval', 'payment', 'security', 'info', 'error', 'success']).withMessage('Invalid category')
  ],
  
  bulk: [
    body('userIds').isArray({ min: 1 }).withMessage('User IDs array is required'),
    body('userIds.*').isMongoId().withMessage('Each user ID must be valid'),
    body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be between 1 and 100 characters'),
    body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be between 1 and 1000 characters'),
    body('notificationType').optional().isIn(['info', 'warning', 'error', 'success', 'reminder', 'system', 'workflow', 'deadline', 'approval']).withMessage('Invalid notification type'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
    body('category').optional().isIn(['general', 'system', 'workflow', 'tax_filing', 'document', 'deadline', 'approval', 'payment', 'security']).withMessage('Invalid category')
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

// User can create notifications for themselves (for background tasks)
router.post('/self', authenticate, notificationValidation.createSelf, NotificationController.createSelfNotification);

// Admin routes
router.post('/', authenticate, authorize(['admin']), notificationValidation.create, NotificationController.createNotification);
router.post('/bulk', authenticate, authorize(['admin']), notificationValidation.bulk, NotificationController.createBulkNotifications);

module.exports = router;