const express = require('express');
const router = express.Router();
const userActionLogController = require('../controllers/userActionLogController');
const { auth: authenticate, authorize } = require('../middleware/auth');
const { body, param, query } = require('express-validator');

/**
 * @swagger
 * components:
 *   schemas:
 *     UserActionLog:
 *       type: object
 *       required:
 *         - userId
 *         - action
 *         - resource
 *       properties:
 *         _id:
 *           type: string
 *           description: The auto-generated id of the user action log
 *         userId:
 *           type: string
 *           description: Reference to the user who performed the action
 *         action:
 *           type: string
 *           description: The action performed
 *         resource:
 *           type: string
 *           description: The resource the action was performed on
 *         details:
 *           type: object
 *           description: Additional details about the action
 *         ipAddress:
 *           type: string
 *           description: IP address from which the action was performed
 *         userAgent:
 *           type: string
 *           description: User agent string from the request
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: When the action was logged
 */

/**
 * @swagger
 * tags:
 *   name: UserActionLogs
 *   description: User action logging and audit trail management
 */

// Validation middleware
const validateUserActionLog = [
  body('userId')
    .optional()
    .isMongoId()
    .withMessage('Invalid user ID format'),
  body('action')
    .notEmpty()
    .withMessage('Action is required')
    .isString()
    .withMessage('Action must be a string'),
  body('resource')
    .notEmpty()
    .withMessage('Resource is required')
    .isString()
    .withMessage('Resource must be a string'),
  body('details')
    .optional()
    .isObject()
    .withMessage('Details must be an object')
];

const validateMongoId = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ID format')
];

const validateUserId = [
  param('userId')
    .isMongoId()
    .withMessage('Invalid user ID format')
];

const validateAction = [
  param('action')
    .notEmpty()
    .withMessage('Action is required')
    .isString()
    .withMessage('Action must be a string')
];

const validateResource = [
  param('resource')
    .notEmpty()
    .withMessage('Resource is required')
    .isString()
    .withMessage('Resource must be a string')
];

const validateDateRange = [
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO 8601 date'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid ISO 8601 date')
];

const validateExportFormat = [
  query('format')
    .optional()
    .isIn(['csv', 'json'])
    .withMessage('Format must be either csv or json')
];

const validateCleanupDays = [
  query('olderThanDays')
    .optional()
    .isInt({ min: 1 })
    .withMessage('olderThanDays must be a positive integer')
];

/**
 * @swagger
 * /api/user-action-logs:
 *   post:
 *     summary: Create a new user action log
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserActionLog'
 *     responses:
 *       201:
 *         description: User action log created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserActionLog'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/', 
  authenticate, 
  validateUserActionLog, 
  userActionLogController.createActionLog
);

/**
 * @swagger
 * /api/user-action-logs:
 *   get:
 *     summary: Get all user action logs with filtering
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Filter by action
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *         description: Filter by resource
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by start date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by end date
 *     responses:
 *       200:
 *         description: User action logs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 logs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UserActionLog'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticate, 
  validateDateRange, 
  userActionLogController.getActionLogs
);

/**
 * @swagger
 * /api/user-action-logs/recent:
 *   get:
 *     summary: Get recent actions for current user
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of recent actions to retrieve
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: User ID (admin only)
 *     responses:
 *       200:
 *         description: Recent actions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/UserActionLog'
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/recent', 
  authenticate, 
  userActionLogController.getRecentActions
);

/**
 * @swagger
 * /api/user-action-logs/stats:
 *   get:
 *     summary: Get action statistics
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Start date for statistics
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: End date for statistics
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID (admin only)
 *       - in: query
 *         name: groupBy
 *         schema:
 *           type: string
 *           enum: [action, resource, user]
 *           default: action
 *         description: Group statistics by field
 *     responses:
 *       200:
 *         description: Action statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 statistics:
 *                   type: array
 *                   items:
 *                     type: object
 *                 period:
 *                   type: object
 *                 groupBy:
 *                   type: string
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/stats', 
  authenticate, 
  validateDateRange, 
  userActionLogController.getActionStatistics
);

/**
 * @swagger
 * /api/user-action-logs/activity-summary:
 *   get:
 *     summary: Get user activity summary
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Start date for summary
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: End date for summary
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: User ID (admin only)
 *     responses:
 *       200:
 *         description: Activity summary retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 summary:
 *                   type: object
 *                 period:
 *                   type: object
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/activity-summary', 
  authenticate, 
  validateDateRange, 
  userActionLogController.getActivitySummary
);

/**
 * @swagger
 * /api/user-action-logs/export:
 *   get:
 *     summary: Export action logs
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, json]
 *           default: csv
 *         description: Export format
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Start date for export
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: End date for export
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Filter by action
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *         description: Filter by resource
 *     responses:
 *       200:
 *         description: Action logs exported successfully
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *           application/json:
 *             schema:
 *               type: string
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/export', 
  authenticate, 
  validateDateRange, 
  validateExportFormat, 
  userActionLogController.exportActionLogs
);

/**
 * @swagger
 * /api/user-action-logs/{id}:
 *   get:
 *     summary: Get user action log by ID
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User action log ID
 *     responses:
 *       200:
 *         description: User action log retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserActionLog'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User action log not found
 *       500:
 *         description: Internal server error
 */
router.get('/:id', 
  authenticate, 
  validateMongoId, 
  userActionLogController.getActionLogById
);

/**
 * @swagger
 * /api/user-action-logs/user/{userId}:
 *   get:
 *     summary: Get action logs by user ID
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Filter by action
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *         description: Filter by resource
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by start date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by end date
 *     responses:
 *       200:
 *         description: User action logs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 logs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UserActionLog'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.get('/user/:userId', 
  authenticate, 
  validateUserId, 
  validateDateRange, 
  userActionLogController.getActionLogsByUser
);

/**
 * @swagger
 * /api/user-action-logs/action/{action}:
 *   get:
 *     summary: Get action logs by action type
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: action
 *         required: true
 *         schema:
 *           type: string
 *         description: Action type
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *         description: Filter by resource
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by start date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by end date
 *     responses:
 *       200:
 *         description: Action logs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 logs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UserActionLog'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/action/:action', 
  authenticate, 
  validateAction, 
  validateDateRange, 
  userActionLogController.getActionLogsByAction
);

/**
 * @swagger
 * /api/user-action-logs/resource/{resource}:
 *   get:
 *     summary: Get action logs by resource
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: resource
 *         required: true
 *         schema:
 *           type: string
 *         description: Resource name
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Filter by action
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by start date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by end date
 *     responses:
 *       200:
 *         description: Resource action logs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 logs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UserActionLog'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/resource/:resource', 
  authenticate, 
  validateResource, 
  validateDateRange, 
  userActionLogController.getActionLogsByResource
);

/**
 * @swagger
 * /api/user-action-logs/cleanup:
 *   delete:
 *     summary: Cleanup old action logs (admin only)
 *     tags: [UserActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: olderThanDays
 *         schema:
 *           type: integer
 *           default: 365
 *         description: Delete logs older than specified days
 *     responses:
 *       200:
 *         description: Old action logs cleaned up successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deletedCount:
 *                   type: integer
 *                 cutoffDate:
 *                   type: string
 *                   format: date-time
 *                 olderThanDays:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.delete('/cleanup', 
  authenticate, 
  authorize(['admin']), 
  validateCleanupDays, 
  userActionLogController.cleanupOldLogs
);

module.exports = router;